-- Episode Club · migration 0005
-- Club members can see each other's progress on shows their club is watching.
-- Ratings + reviews move to their own table so RLS can hide them row by row: you only receive a
-- clubmate's rating/review for an episode once you've marked that same episode watched yourself.
-- Run after 0004. Existing ratings and reviews are carried over.

-- ─────────────────────────────────────────────────────────────
-- HELPERS (security definer so policies don't recurse through each other's RLS)
-- ─────────────────────────────────────────────────────────────

-- True if you and p_user_id are in at least one club that has this show on its bill.
create function public.shares_club_watching(p_user_id uuid, p_tmdb_id integer)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.club_members mine
    join public.club_members theirs on theirs.club_id = mine.club_id
    join public.club_shows cs on cs.club_id = mine.club_id and cs.tmdb_id = p_tmdb_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
  );
$$;

-- True if you have marked this episode watched.
create function public.has_watched(p_tmdb_id integer, p_season integer, p_episode integer)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.episode_watches
    where user_id = (select auth.uid())
      and tmdb_id = p_tmdb_id and season_number = p_season and episode_number = p_episode
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- REVIEWS TABLE (rating and/or text, only on episodes you've watched)
-- ─────────────────────────────────────────────────────────────
create table public.episode_reviews (
  user_id        uuid not null default auth.uid(),
  tmdb_id        integer not null,
  season_number  integer not null,
  episode_number integer not null,
  rating         smallint check (rating between 1 and 5),
  review         text check (review is null or char_length(review) between 1 and 2000),
  updated_at     timestamptz not null default now(),
  check (rating is not null or review is not null),
  primary key (user_id, tmdb_id, season_number, episode_number),
  -- Unmarking an episode deletes your review of it.
  foreign key (user_id, tmdb_id, season_number, episode_number)
    references public.episode_watches (user_id, tmdb_id, season_number, episode_number) on delete cascade
);

create index episode_reviews_show_idx on public.episode_reviews (tmdb_id, season_number, episode_number);

-- Carry over anything saved under 0004, then drop the old columns.
insert into public.episode_reviews (user_id, tmdb_id, season_number, episode_number, rating, review, updated_at)
select user_id, tmdb_id, season_number, episode_number, rating, review, updated_at
from public.episode_watches
where rating is not null or review is not null;

alter table public.episode_watches drop column rating, drop column review;

-- ─────────────────────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────────────────────

-- Progress (which episodes someone has watched) is visible to clubmates watching the same show.
drop policy "episode_watches: read own" on public.episode_watches;
create policy "episode_watches: read own and clubmates"
  on public.episode_watches for select to authenticated
  using (user_id = (select auth.uid()) or public.shares_club_watching(user_id, tmdb_id));

-- Reviews: yours always; a clubmate's only once you've watched that episode too.
alter table public.episode_reviews enable row level security;
revoke all on public.episode_reviews from anon, authenticated;

create policy "episode_reviews: read own, or clubmates' once you've watched"
  on public.episode_reviews for select to authenticated
  using (
    user_id = (select auth.uid())
    or (public.shares_club_watching(user_id, tmdb_id) and public.has_watched(tmdb_id, season_number, episode_number))
  );

create policy "episode_reviews: insert own"
  on public.episode_reviews for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "episode_reviews: update own"
  on public.episode_reviews for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "episode_reviews: delete own"
  on public.episode_reviews for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.episode_reviews to authenticated;

-- ─────────────────────────────────────────────────────────────
-- RPCs
-- ─────────────────────────────────────────────────────────────

-- Save one episode log atomically. Runs as the caller, so the RLS policies above still apply.
-- Every save touches episode_watches.updated_at, which tells clubmates' pages (via realtime) to refresh,
-- even when only a review changed on an episode they can't unlock yet.
create function public.log_episode(
  p_tmdb_id integer, p_season integer, p_episode integer,
  p_watched boolean, p_rating smallint, p_review text
)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_review text := nullif(btrim(coalesce(p_review, '')), '');
begin
  if v_uid is null then
    raise exception 'You need to be signed in.' using errcode = '28000';
  end if;

  if not p_watched then
    delete from public.episode_watches
    where user_id = v_uid and tmdb_id = p_tmdb_id and season_number = p_season and episode_number = p_episode;
    return; -- the review goes with it (on delete cascade)
  end if;

  insert into public.episode_watches (user_id, tmdb_id, season_number, episode_number)
  values (v_uid, p_tmdb_id, p_season, p_episode)
  on conflict (user_id, tmdb_id, season_number, episode_number) do update set updated_at = now();

  if p_rating is null and v_review is null then
    delete from public.episode_reviews
    where user_id = v_uid and tmdb_id = p_tmdb_id and season_number = p_season and episode_number = p_episode;
  else
    insert into public.episode_reviews (user_id, tmdb_id, season_number, episode_number, rating, review)
    values (v_uid, p_tmdb_id, p_season, p_episode, p_rating, v_review)
    on conflict (user_id, tmdb_id, season_number, episode_number)
      do update set rating = excluded.rating, review = excluded.review, updated_at = now();
  end if;
end;
$$;

-- For "Watch to unlock · 2 reviews hidden": how many clubmate reviews exist on episodes you haven't
-- watched. Returns counts only, never the ratings or text.
create function public.club_hidden_review_counts(p_club_id uuid, p_tmdb_id integer)
returns table (season_number integer, episode_number integer, hidden integer)
language sql stable security definer set search_path = ''
as $$
  select r.season_number, r.episode_number, count(*)::integer
  from public.episode_reviews r
  join public.club_members m on m.club_id = p_club_id and m.user_id = r.user_id
  where r.tmdb_id = p_tmdb_id
    and r.user_id <> (select auth.uid())
    and public.is_club_member(p_club_id)
    and exists (select 1 from public.club_shows cs where cs.club_id = p_club_id and cs.tmdb_id = p_tmdb_id)
    and not exists (
      select 1 from public.episode_watches w
      where w.user_id = (select auth.uid())
        and w.tmdb_id = r.tmdb_id and w.season_number = r.season_number and w.episode_number = r.episode_number
    )
  group by r.season_number, r.episode_number;
$$;

revoke execute on function
  public.shares_club_watching(uuid, integer), public.has_watched(integer, integer, integer),
  public.log_episode(integer, integer, integer, boolean, smallint, text),
  public.club_hidden_review_counts(uuid, integer)
from public, anon;

grant execute on function
  public.shares_club_watching(uuid, integer), public.has_watched(integer, integer, integer),
  public.log_episode(integer, integer, integer, boolean, smallint, text),
  public.club_hidden_review_counts(uuid, integer)
to authenticated;

-- ─────────────────────────────────────────────────────────────
-- REALTIME
-- ─────────────────────────────────────────────────────────────
-- We don't publish these tables via postgres_changes: Realtime can't apply RLS to DELETE events,
-- so every signed-in user would see who un-logged what. Instead each change sends an empty
-- "changed" ping on a private broadcast channel per club ("club:<club id>:show:<tmdb id>").
-- Only that club's members may listen, and the ping carries no data. Pages refetch through RLS.

-- Who may listen to a topic: members of the club named in it.
create function public.can_listen_to_club_topic(p_topic text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when p_topic ~ '^club:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:show:[0-9]+$'
      then public.is_club_member(split_part(p_topic, ':', 2)::uuid)
    else false
  end;
$$;

revoke execute on function public.can_listen_to_club_topic(text) from public, anon;
grant execute on function public.can_listen_to_club_topic(text) to authenticated;

-- Ping every club that has this member and this show. Never lets a realtime hiccup fail a save.
create function public.ping_club_show_activity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_row  record := coalesce(new, old);
  v_club uuid;
begin
  for v_club in
    select m.club_id
    from public.club_members m
    join public.club_shows cs on cs.club_id = m.club_id and cs.tmdb_id = v_row.tmdb_id
    where m.user_id = v_row.user_id
  loop
    begin
      perform realtime.send('{}'::jsonb, 'changed', format('club:%s:show:%s', v_club, v_row.tmdb_id), true);
    exception when others then
      null; -- e.g. no realtime schema (local tests)
    end;
  end loop;
  return null;
end;
$$;

revoke execute on function public.ping_club_show_activity() from public, anon, authenticated;

create trigger episode_watches_ping
  after insert or update or delete on public.episode_watches
  for each row execute function public.ping_club_show_activity();

create trigger episode_reviews_ping
  after insert or update or delete on public.episode_reviews
  for each row execute function public.ping_club_show_activity();

-- Authorize private channels. (Skipped where Supabase Realtime isn't installed, e.g. local tests.)
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute $p$
      create policy "club members receive show pings"
        on realtime.messages for select to authenticated
        using (realtime.messages.extension = 'broadcast' and public.can_listen_to_club_topic((select realtime.topic())))
    $p$;
  end if;
end;
$$;
