-- Episode Club · migration 0006
-- "What should we watch next?": the club's taste data for the AI, and a saved copy of its answer.
--
-- Privacy: the AI's answer is shown to every member, so it may only be built from things every
-- member is allowed to see. club_taste_data() returns
--   • each member's watch count and AVERAGE rating per club show (no per-episode ratings), and
--   • review snippets only from episodes that EVERY member has logged (unlocked for the whole club).
-- Locked reviews never leave the database, so the AI can't quote or spoil them.

create function public.club_taste_data(p_club_id uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with members as (
    select m.user_id, coalesce(p.display_name, 'Member') as name
    from public.club_members m
    join public.profiles p on p.id = m.user_id
    where m.club_id = p_club_id and public.is_club_member(p_club_id)
  ),
  club_shows as (
    select s.tmdb_id, s.name, extract(year from s.first_air_date)::integer as year
    from public.club_shows cs
    join public.shows s on s.tmdb_id = cs.tmdb_id
    where cs.club_id = p_club_id and public.is_club_member(p_club_id)
  ),
  watched as (
    select w.user_id, w.tmdb_id, count(*)::integer as episodes_watched
    from public.episode_watches w
    join members using (user_id)
    join club_shows using (tmdb_id)
    group by w.user_id, w.tmdb_id
  ),
  ratings as (
    select r.user_id, r.tmdb_id, round(avg(r.rating)::numeric, 1) as avg_rating, count(*)::integer as episodes_rated
    from public.episode_reviews r
    join members using (user_id)
    join club_shows using (tmdb_id)
    where r.rating is not null
    group by r.user_id, r.tmdb_id
  ),
  -- Episodes every member has logged: their reviews are already visible to the whole club.
  shared_episodes as (
    select w.tmdb_id, w.season_number, w.episode_number
    from public.episode_watches w
    join members using (user_id)
    join club_shows using (tmdb_id)
    group by w.tmdb_id, w.season_number, w.episode_number
    having count(distinct w.user_id) = (select count(*) from members)
  ),
  snippets as (
    select r.user_id, r.tmdb_id, r.season_number, r.episode_number, r.rating, left(r.review, 280) as review
    from public.episode_reviews r
    join members using (user_id)
    join shared_episodes using (tmdb_id, season_number, episode_number)
    where r.review is not null
    order by r.updated_at desc
    limit 80
  )
  select case when public.is_club_member(p_club_id) then jsonb_build_object(
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', user_id, 'name', name) order by name), '[]'::jsonb) from members),
    'shows', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'tmdb_id', s.tmdb_id,
        'name', s.name,
        'year', s.year,
        'members', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', w.user_id,
            'episodes_watched', w.episodes_watched,
            'avg_rating', r.avg_rating,
            'episodes_rated', coalesce(r.episodes_rated, 0)
          )), '[]'::jsonb)
          from watched w
          left join ratings r on r.user_id = w.user_id and r.tmdb_id = w.tmdb_id
          where w.tmdb_id = s.tmdb_id
        )
      ) order by s.name), '[]'::jsonb)
      from club_shows s
    ),
    'snippets', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'member_id', sn.user_id,
        'tmdb_id', sn.tmdb_id,
        'episode', format('S%s E%s', sn.season_number, sn.episode_number),
        'rating', sn.rating,
        'text', sn.review
      )), '[]'::jsonb)
      from snippets sn
    )
  ) end;
$$;

revoke execute on function public.club_taste_data(uuid) from public, anon;
grant execute on function public.club_taste_data(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- SAVED RESULTS (one per club; Refresh replaces it)
-- ─────────────────────────────────────────────────────────────
create table public.club_recommendations (
  club_id      uuid primary key references public.clubs (id) on delete cascade,
  result       jsonb not null,
  model        text not null,
  generated_by uuid references public.profiles (id) on delete set null,
  generated_at timestamptz not null default now()
);

alter table public.club_recommendations enable row level security;
revoke all on public.club_recommendations from anon, authenticated;

-- Members read their club's result. Only the server (service_role) writes it, after calling the AI,
-- so a member can't post made-up "AI" text that the rest of the club would see.
create policy "club_recommendations: members read"
  on public.club_recommendations for select to authenticated
  using (public.is_club_member(club_id));

grant select on public.club_recommendations to authenticated;
grant select, insert, update, delete on public.club_recommendations to service_role;
