-- Episode Club · migration 0003
-- Shows, seasons and episodes (a shared cache of TMDB data) + which shows each club is watching.
-- The TMDB cache is written only by the server using the secret key; signed-in users can read it.

-- ─────────────────────────────────────────────────────────────
-- TMDB CACHE
-- ─────────────────────────────────────────────────────────────
create table public.shows (
  tmdb_id            integer primary key check (tmdb_id > 0),
  name               text not null,
  original_name      text,
  overview           text,
  poster_path        text,
  backdrop_path      text,
  first_air_date     date,
  status             text,
  number_of_seasons  integer not null default 0,
  number_of_episodes integer not null default 0,
  refreshed_at       timestamptz not null default now()
);

create table public.seasons (
  tmdb_id       integer not null references public.shows (tmdb_id) on delete cascade,
  season_number integer not null check (season_number >= 0),  -- 0 = "Specials"
  name          text not null default '',
  overview      text,
  poster_path   text,
  air_date      date,
  episode_count integer not null default 0,
  primary key (tmdb_id, season_number)
);

create table public.episodes (
  tmdb_id        integer not null,
  season_number  integer not null,
  episode_number integer not null check (episode_number >= 0),
  name           text not null default '',
  overview       text,
  air_date       date,
  runtime        integer,
  still_path     text,
  primary key (tmdb_id, season_number, episode_number),
  foreign key (tmdb_id, season_number) references public.seasons (tmdb_id, season_number) on delete cascade
);

-- ─────────────────────────────────────────────────────────────
-- CLUB SHOWS
-- ─────────────────────────────────────────────────────────────
create table public.club_shows (
  id       uuid primary key default gen_random_uuid(),
  club_id  uuid not null references public.clubs (id) on delete cascade,
  tmdb_id  integer not null references public.shows (tmdb_id),
  added_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  unique (club_id, tmdb_id)
);

create index club_shows_tmdb_id_idx on public.club_shows (tmdb_id);

-- ─────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY + GRANTS
-- ─────────────────────────────────────────────────────────────
alter table public.shows      enable row level security;
alter table public.seasons    enable row level security;
alter table public.episodes   enable row level security;
alter table public.club_shows enable row level security;

revoke all on public.shows, public.seasons, public.episodes, public.club_shows from anon, authenticated;

-- TMDB data is public info: any signed-in user can read it, nobody but the server can write it.
create policy "shows: signed-in read"    on public.shows    for select to authenticated using (true);
create policy "seasons: signed-in read"  on public.seasons  for select to authenticated using (true);
create policy "episodes: signed-in read" on public.episodes for select to authenticated using (true);
grant select on public.shows, public.seasons, public.episodes to authenticated;

-- The server's secret key uses service_role (bypasses RLS, but still needs table privileges).
grant select, insert, update, delete on public.shows, public.seasons, public.episodes to service_role;
grant select on public.clubs, public.club_members, public.club_shows to service_role;

-- club_shows: members see their club's shows and can add shows as themselves.
create policy "club_shows: members read"
  on public.club_shows for select to authenticated
  using (public.is_club_member(club_id));

create policy "club_shows: members add"
  on public.club_shows for insert to authenticated
  with check (public.is_club_member(club_id) and added_by = (select auth.uid()));

grant select on public.club_shows to authenticated;
grant insert (club_id, tmdb_id, added_by) on public.club_shows to authenticated;
