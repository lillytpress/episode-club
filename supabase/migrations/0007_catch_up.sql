-- Episode Club · migration 0007
-- "Catch me up": mark every episode up to a chosen one as watched in one batch, with a short undo.
-- Catch-up rows are plain watches (no rating, no review), so they count toward progress, the race
-- board and the "same page" banner, and unlock clubmates' reviews like any other watch.

-- Which catch-up batch added a watch. Cleared as soon as you log that episode yourself, so undo
-- never removes an episode you've rated or re-logged.
alter table public.episode_watches add column catch_up_batch uuid;
create index episode_watches_batch_idx on public.episode_watches (user_id, catch_up_batch) where catch_up_batch is not null;

-- Mark S1 E1 … p_season/p_episode watched. Specials (season 0) are skipped; episodes you've already
-- logged are left exactly as they are. Runs as the caller, so RLS still applies.
create function public.catch_up_to(p_tmdb_id integer, p_season integer, p_episode integer)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_batch uuid := gen_random_uuid();
  v_added integer;
begin
  if v_uid is null then
    raise exception 'You need to be signed in.' using errcode = '28000';
  end if;
  if p_season < 1 or not exists (
    select 1 from public.episodes
    where tmdb_id = p_tmdb_id and season_number = p_season and episode_number = p_episode
  ) then
    raise exception 'That episode isn''t in our listings.' using errcode = 'P0002';
  end if;

  insert into public.episode_watches (user_id, tmdb_id, season_number, episode_number, catch_up_batch)
  select v_uid, e.tmdb_id, e.season_number, e.episode_number, v_batch
  from public.episodes e
  where e.tmdb_id = p_tmdb_id
    and e.season_number > 0
    and (e.season_number < p_season or (e.season_number = p_season and e.episode_number <= p_episode))
  on conflict (user_id, tmdb_id, season_number, episode_number) do nothing;
  get diagnostics v_added = row_count;

  return jsonb_build_object('batch_id', v_batch, 'added', v_added);
end;
$$;

-- Undo a catch-up: removes only the episodes that batch added (and haven't been logged since).
-- Allowed for two minutes; the app offers it for 30 seconds.
create function public.undo_catch_up(p_batch uuid)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  v_removed integer;
begin
  delete from public.episode_watches
  where user_id = (select auth.uid())
    and catch_up_batch = p_batch
    and watched_at > now() - interval '2 minutes';
  get diagnostics v_removed = row_count;
  return v_removed;
end;
$$;

-- Same as 0005's log_episode, except logging an episode clears its catch-up tag,
-- so a later undo can't remove an episode you've rated or re-logged.
create or replace function public.log_episode(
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
    return;
  end if;

  insert into public.episode_watches (user_id, tmdb_id, season_number, episode_number)
  values (v_uid, p_tmdb_id, p_season, p_episode)
  on conflict (user_id, tmdb_id, season_number, episode_number)
    do update set updated_at = now(), catch_up_batch = null;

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

revoke execute on function public.catch_up_to(integer, integer, integer), public.undo_catch_up(uuid) from public, anon;
grant execute on function public.catch_up_to(integer, integer, integer), public.undo_catch_up(uuid) to authenticated;
