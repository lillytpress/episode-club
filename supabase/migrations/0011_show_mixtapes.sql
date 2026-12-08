-- Episode Club · migration 0011
-- Show Mixtape: a Claude-curated playlist that captures a show's vibe, shared by the whole club.
--
-- Rows are append-only history: making or remixing a tape inserts a new row and the app shows the
-- newest one per (club, show). input_hash lets the server return the cached tape when nothing about
-- the show (or the prompt) has changed. `remix` marks rows created by "Remix" so the daily remix
-- limit (3 per show per club) counts only those.
--
-- Spoilers: tapes are built only from series-level info (title, genres, years, series overview),
-- never from member reviews or episode synopses, so every member can safely see them.

create table public.show_mixtapes (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null,
  tmdb_id     integer not null,
  title       text not null check (char_length(title) between 1 and 120),
  tagline     text not null check (char_length(tagline) <= 240),
  tracks      jsonb not null check (jsonb_typeof(tracks) = 'array'),
  input_hash  text not null,
  model       text not null,
  remix       boolean not null default false,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  -- A tape can only exist for a show that's on that club's bill. Goes away with the club.
  foreign key (club_id, tmdb_id) references public.club_shows (club_id, tmdb_id) on delete cascade
);

-- "Newest tape for this show in this club" and "remixes in the last day" both read this index.
create index show_mixtapes_latest_idx on public.show_mixtapes (club_id, tmdb_id, created_at desc);

alter table public.show_mixtapes enable row level security;
revoke all on public.show_mixtapes from anon, authenticated;

-- Members read their club's tapes. Only the server (service_role) writes them, after checking
-- membership and calling the AI, so a member can't post a made-up "AI" tape the club would see.
create policy "show_mixtapes: members read"
  on public.show_mixtapes for select to authenticated
  using (public.is_club_member(club_id));

grant select on public.show_mixtapes to authenticated;
grant select, insert, update, delete on public.show_mixtapes to service_role;
