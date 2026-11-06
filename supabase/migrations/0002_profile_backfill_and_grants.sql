-- Episode Club · migration 0002
-- Fixes onboarding loop: users created before 0001 ran never got a profile row,
-- so saving the profile updated 0 rows. Also makes table grants explicit instead
-- of relying on Supabase's default privileges.
-- Safe to run more than once.

-- 1. Backfill a profile for every existing auth user.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- 2. Self-heal: lets the app create the signed-in user's profile if it's ever missing.
create or replace function public.ensure_profile()
returns void
language sql volatile security definer set search_path = ''
as $$
  insert into public.profiles (id)
  select (select auth.uid())
  where (select auth.uid()) is not null
  on conflict (id) do nothing;
$$;

revoke execute on function public.ensure_profile() from public, anon;
grant execute on function public.ensure_profile() to authenticated;

-- 3. Explicit privileges (RLS policies still decide which rows).
grant usage on schema public to authenticated;
grant select on public.profiles, public.clubs, public.club_members to authenticated;
grant update (display_name, avatar_emoji) on public.profiles to authenticated;
grant update (name, emoji) on public.clubs to authenticated;
grant delete on public.clubs, public.club_members to authenticated;
