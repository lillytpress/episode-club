-- Episode Club · migration 0009
-- "Everyone's on the same page" discussion questions: a saved copy of Claude's questions per club
-- and episode, so the AI isn't called on every page load. "New questions" replaces the row.
--
-- Privacy: questions are only generated once EVERY club member has logged the episode, so the
-- ratings and reviews they quote are already unlocked for the whole club (see 0005).

create table public.club_discussion_questions (
  club_id        uuid not null references public.clubs (id) on delete cascade,
  tmdb_id        integer not null,
  season_number  integer not null,
  episode_number integer not null,
  questions      jsonb not null,
  model          text not null,
  generated_by   uuid references public.profiles (id) on delete set null,
  generated_at   timestamptz not null default now(),
  primary key (club_id, tmdb_id, season_number, episode_number),
  foreign key (tmdb_id, season_number, episode_number)
    references public.episodes (tmdb_id, season_number, episode_number) on delete cascade
);

alter table public.club_discussion_questions enable row level security;
revoke all on public.club_discussion_questions from anon, authenticated;

-- Members read their club's questions. Only the server (service_role) writes them, after calling
-- the AI, so a member can't post made-up "AI" questions the rest of the club would see.
create policy "club_discussion_questions: members read"
  on public.club_discussion_questions for select to authenticated
  using (public.is_club_member(club_id));

grant select on public.club_discussion_questions to authenticated;
grant select, insert, update, delete on public.club_discussion_questions to service_role;
