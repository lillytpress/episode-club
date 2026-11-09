-- Episode Club · migration 0008
-- Remove a show from a club by archiving it. Nothing else is deleted: everyone's episode logs,
-- ratings and reviews stay, and the show moves to the club's "Watched together" shelf.
--   • The club host, or the member who added the show (club_shows.added_by), can archive it.
--   • Only the host can restore it.
-- Enforced by RLS. Members can't delete club_shows rows at all.

alter table public.club_shows
  add column archived_at timestamptz,
  add column archived_by uuid references public.profiles (id) on delete set null;

-- Who archived it and when are stamped by the database, never taken from the request.
create function public.stamp_club_show_archive()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    new.archived_at := now();
    new.archived_by := (select auth.uid());
  elsif new.archived_at is null then
    new.archived_by := null;
  else
    -- Already archived: keep the original stamp.
    new.archived_at := old.archived_at;
    new.archived_by := old.archived_by;
  end if;
  return new;
end;
$$;

create trigger club_shows_stamp_archive
  before update of archived_at, archived_by on public.club_shows
  for each row execute function public.stamp_club_show_archive();

-- Host: archive or restore. Whoever added it: archive only (the new row must stay archived).
create policy "club_shows: host or adder archives, host restores"
  on public.club_shows for update to authenticated
  using (public.is_club_owner(club_id) or added_by = (select auth.uid()))
  with check (public.is_club_owner(club_id) or (added_by = (select auth.uid()) and archived_at is not null));

grant update (archived_at, archived_by) on public.club_shows to authenticated;
