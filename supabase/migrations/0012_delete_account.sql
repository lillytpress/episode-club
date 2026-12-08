-- Episode Club · migration 0012
-- Delete account. Removes the person and everything that's only theirs, without taking anything
-- away from the clubs they were in:
--   • Their profile, memberships, episode logs, ratings and reviews are deleted (existing cascades).
--   • Clubs they host with other members are handed to the member who joined earliest.
--   • Clubs where they're the only member are deleted.
--   • Shows they added stay on the club's list ("Added by a former member"), and clubs they created
--     keep existing. Before this migration both of those were ON DELETE CASCADE, which would have
--     wiped clubs and shows out from under everyone else.

-- Clubs and club shows outlive whoever created/added them.
alter table public.clubs alter column created_by drop not null;
alter table public.clubs drop constraint clubs_created_by_fkey;
alter table public.clubs
  add constraint clubs_created_by_fkey foreign key (created_by) references public.profiles (id) on delete set null;

alter table public.club_shows alter column added_by drop not null;
alter table public.club_shows drop constraint club_shows_added_by_fkey;
alter table public.club_shows
  add constraint club_shows_added_by_fkey foreign key (added_by) references public.profiles (id) on delete set null;

-- 0008's archive-stamp trigger restores archived_by on every update of an archived show, which also
-- undoes the ON DELETE SET NULL above when whoever archived it deletes their account (the delete then
-- fails). Same rules as before, except a server-side change (no signed-in user, e.g. that cascade)
-- may clear the stamp. Signed-in users still can't rewrite or erase it.
create or replace function public.stamp_club_show_archive()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    new.archived_at := now();
    new.archived_by := (select auth.uid());
  elsif new.archived_at is null then
    new.archived_by := null;
  elsif new.archived_by is null and (select auth.uid()) is null then
    new.archived_at := old.archived_at;  -- the archiver's account was deleted: keep the date, drop the name
  else
    -- Already archived: keep the original stamp.
    new.archived_at := old.archived_at;
    new.archived_by := old.archived_by;
  end if;
  return new;
end;
$$;

-- Called only by the server (service_role), with the user id from the verified session, after the
-- person has confirmed. One transaction: either everything happens or nothing does.
create function public.delete_account(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_club uuid;
  v_next uuid;
begin
  if p_user_id is null then
    raise exception 'No user given.' using errcode = '22004';
  end if;

  for v_club in
    select club_id from public.club_members where user_id = p_user_id and role = 'owner'
  loop
    select user_id into v_next
    from public.club_members
    where club_id = v_club and user_id <> p_user_id
    order by joined_at, user_id
    limit 1;

    if v_next is null then
      delete from public.clubs where id = v_club;  -- nobody else in it
    else
      update public.club_members set role = 'owner' where club_id = v_club and user_id = v_next;
    end if;
  end loop;

  -- Cascades to profiles → memberships, episode logs → reviews. Sets club/show credits to null.
  delete from auth.users where id = p_user_id;
end;
$$;

revoke execute on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;
