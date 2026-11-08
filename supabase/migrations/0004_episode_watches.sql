-- Episode Club · migration 0004
-- Per-user episode tracking: a row means "I watched this episode", with an optional 1–5 star rating and review.
-- Unmarking an episode deletes the row.

create table public.episode_watches (
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tmdb_id        integer not null,
  season_number  integer not null,
  episode_number integer not null,
  rating         smallint check (rating between 1 and 5),
  review         text check (review is null or char_length(review) between 1 and 2000),
  watched_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, tmdb_id, season_number, episode_number),
  foreign key (tmdb_id, season_number, episode_number)
    references public.episodes (tmdb_id, season_number, episode_number) on delete cascade
);

-- The show page loads "all my watches for this show".
create index episode_watches_user_show_idx on public.episode_watches (user_id, tmdb_id);
-- Lets episode deletes cascade without a scan.
create index episode_watches_episode_idx on public.episode_watches (tmdb_id, season_number, episode_number);

alter table public.episode_watches enable row level security;
revoke all on public.episode_watches from anon, authenticated;

create policy "episode_watches: read own"
  on public.episode_watches for select to authenticated
  using (user_id = (select auth.uid()));

create policy "episode_watches: insert own"
  on public.episode_watches for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "episode_watches: update own"
  on public.episode_watches for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "episode_watches: delete own"
  on public.episode_watches for delete to authenticated
  using (user_id = (select auth.uid()));

-- Upserts (insert … on conflict do update) need insert + update; RLS keeps them to your own rows.
grant select, insert, update, delete on public.episode_watches to authenticated;
