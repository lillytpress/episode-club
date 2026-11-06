-- Episode Club · migration 0001
-- Profiles, clubs, memberships, Row Level Security, and the create/join RPCs.
-- Paste this whole file into Supabase → SQL Editor → Run. It is safe to run once on a fresh project.

create extension if not exists pgcrypto with schema extensions;

-- ─────────────────────────────────────────────────────────────
-- PROFILES
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 1 and 30),
  avatar_emoji text not null default '📺' check (char_length(avatar_emoji) between 1 and 16),
  created_at   timestamptz not null default now()
);

-- Every new auth user gets a profile row automatically (display_name filled in during onboarding).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- CLUBS + MEMBERS
-- ─────────────────────────────────────────────────────────────
create table public.clubs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  emoji       text not null default '🍿' check (char_length(emoji) between 1 and 16),
  invite_code char(6) not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  created_by  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table public.club_members (
  club_id   uuid not null references public.clubs (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

create index club_members_user_id_idx on public.club_members (user_id);

-- ─────────────────────────────────────────────────────────────
-- HELPER FUNCTIONS (security definer → no RLS recursion)
-- ─────────────────────────────────────────────────────────────
create function public.is_club_member(p_club_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.club_members
    where club_id = p_club_id and user_id = (select auth.uid())
  );
$$;

create function public.is_club_owner(p_club_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.club_members
    where club_id = p_club_id and user_id = (select auth.uid()) and role = 'owner'
  );
$$;

create function public.shares_club_with(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.club_members mine
    join public.club_members theirs on theirs.club_id = mine.club_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
  );
$$;

-- 6 chars from a 32-symbol alphabet (no 0/O/1/I). 256 % 32 = 0, so no modulo bias.
create function public.generate_invite_code()
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(6);
  code text := '';
begin
  for i in 0..5 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return code;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- RPCs
-- ─────────────────────────────────────────────────────────────
create function public.create_club(p_name text, p_emoji text)
returns public.clubs
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_club public.clubs;
begin
  if v_uid is null then
    raise exception 'You need to be signed in.' using errcode = '28000';
  end if;

  for attempt in 1..10 loop
    begin
      insert into public.clubs (name, emoji, created_by, invite_code)
      values (btrim(p_name), coalesce(nullif(btrim(p_emoji), ''), '🍿'), v_uid, public.generate_invite_code())
      returning * into v_club;
      exit;
    exception when unique_violation then
      if attempt = 10 then raise; end if;  -- astronomically unlikely
    end;
  end loop;

  insert into public.club_members (club_id, user_id, role) values (v_club.id, v_uid, 'owner');
  return v_club;
end;
$$;

create function public.join_club(p_code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_club_id uuid;
begin
  if v_uid is null then
    raise exception 'You need to be signed in.' using errcode = '28000';
  end if;

  select id into v_club_id from public.clubs where invite_code = upper(btrim(p_code));
  if v_club_id is null then
    raise exception 'No club found with that code.' using errcode = 'P0002';
  end if;

  insert into public.club_members (club_id, user_id, role)
  values (v_club_id, v_uid, 'member')
  on conflict (club_id, user_id) do nothing;

  return v_club_id;
end;
$$;

-- Lets the /join/[code] page show "Join Couch Potatoes 🥔?" before you're a member.
create function public.preview_club(p_code text)
returns table (name text, emoji text, member_count bigint)
language sql stable security definer set search_path = ''
as $$
  select c.name, c.emoji, (select count(*) from public.club_members m where m.club_id = c.id)
  from public.clubs c
  where c.invite_code = upper(btrim(p_code))
    and (select auth.uid()) is not null;
$$;

-- Lock function execution down to signed-in users.
revoke execute on function
  public.handle_new_user(), public.is_club_member(uuid), public.is_club_owner(uuid),
  public.shares_club_with(uuid), public.generate_invite_code(),
  public.create_club(text, text), public.join_club(text), public.preview_club(text)
from public, anon;

grant execute on function
  public.is_club_member(uuid), public.is_club_owner(uuid), public.shares_club_with(uuid),
  public.create_club(text, text), public.join_club(text), public.preview_club(text)
to authenticated;

-- ─────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ─────────────────────────────────────────────────────────────
alter table public.profiles     enable row level security;
alter table public.clubs        enable row level security;
alter table public.club_members enable row level security;

-- Anonymous visitors get nothing; signed-in users only get what policies allow.
revoke all on public.profiles, public.clubs, public.club_members from anon;

-- profiles: see yourself + anyone you share a club with; edit only your own name/emoji.
create policy "profiles: read self and clubmates"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_club_with(id));

create policy "profiles: update self"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name, avatar_emoji) on public.profiles to authenticated;

-- clubs: members read; owner renames/deletes. Creation goes through create_club().
create policy "clubs: members read"
  on public.clubs for select to authenticated
  using (public.is_club_member(id));

create policy "clubs: owner updates"
  on public.clubs for update to authenticated
  using (public.is_club_owner(id))
  with check (public.is_club_owner(id));

create policy "clubs: owner deletes"
  on public.clubs for delete to authenticated
  using (public.is_club_owner(id));

revoke insert, update on public.clubs from authenticated;
grant update (name, emoji) on public.clubs to authenticated;

-- club_members: members see the roster; non-owners can leave. Joining goes through join_club().
create policy "club_members: members read"
  on public.club_members for select to authenticated
  using (public.is_club_member(club_id));

create policy "club_members: leave club"
  on public.club_members for delete to authenticated
  using (user_id = (select auth.uid()) and role = 'member');

revoke insert, update on public.club_members from authenticated;
