-- Episode Club · migration 0013
-- Finished vs. dropped. Moving a show to the "Watched together" shelf now records why:
--   • 'finished': the club watched it through. The shelf shows a "The End" stamp, and the database
--     notes the last season that had aired, so the app can flag a new season later.
--   • 'dropped':  the club gave up on it (the default, same as removing before this migration).
-- Shows shelved before this migration keep shelf_reason = null and still read "Removed".
-- Same permissions as 0008: the host or whoever added the show shelves it; only the host restores.

alter table public.club_shows
  add column shelf_reason text check (shelf_reason in ('finished', 'dropped')),
  add column finished_season smallint;

-- The stamp trigger now also owns the reason and the season: set once when shelving, cleared on
-- restore, and never rewritten while it sits on the shelf. finished_season is always computed here
-- (from the episodes cache), never taken from the request.
create or replace function public.stamp_club_show_archive()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    new.archived_at := now();
    new.archived_by := (select auth.uid());
    new.shelf_reason := coalesce(new.shelf_reason, 'dropped');
    new.finished_season := case when new.shelf_reason = 'finished' then coalesce(
      (select max(e.season_number) from public.episodes e
        where e.tmdb_id = new.tmdb_id and e.season_number > 0 and e.air_date <= current_date),
      (select s.number_of_seasons from public.shows s where s.tmdb_id = new.tmdb_id)
    ) end;
  elsif new.archived_at is null then
    new.archived_by := null;
    new.shelf_reason := null;
    new.finished_season := null;
  elsif new.archived_by is null and (select auth.uid()) is null then
    -- The archiver's account was deleted (0012): keep the date and reason, drop the name.
    new.archived_at := old.archived_at;
    new.shelf_reason := old.shelf_reason;
    new.finished_season := old.finished_season;
  else
    -- Already shelved: keep the original stamp.
    new.archived_at := old.archived_at;
    new.archived_by := old.archived_by;
    new.shelf_reason := old.shelf_reason;
    new.finished_season := old.finished_season;
  end if;
  return new;
end;
$$;

drop trigger club_shows_stamp_archive on public.club_shows;
create trigger club_shows_stamp_archive
  before update of archived_at, archived_by, shelf_reason, finished_season on public.club_shows
  for each row execute function public.stamp_club_show_archive();

grant update (shelf_reason) on public.club_shows to authenticated;
