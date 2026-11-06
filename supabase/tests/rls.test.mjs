import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";

const db = new PGlite({ extensions: { pgcrypto } });
const dir = new URL("../migrations/", import.meta.url);
const migrations = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

// Minimal Supabase stand-ins
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema extensions;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public, extensions to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
`);
// A user who signed up BEFORE the migrations ran (no trigger yet) — the onboarding-loop bug.
const EARLY = "eeeeeeee-0000-4000-8000-000000000009";
await db.exec(`insert into auth.users values ('${EARLY}', 'early@x')`);
for (const f of migrations) await db.exec(readFileSync(new URL(f, dir), "utf8"));

const A = "aaaaaaaa-0000-4000-8000-000000000001", B = "bbbbbbbb-0000-4000-8000-000000000002", C = "cccccccc-0000-4000-8000-000000000003";
await db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x'),('${C}','c@x')`);

let pass = 0, fail = 0;
async function as(uid, sql) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid && uid !== "service" ? uid : ""}', false); set role ${uid === "service" ? "service_role" : uid ? "authenticated" : "anon"};`);
  try { return { rows: (await db.query(sql)).rows, affected: null }; }
  catch (e) { return { error: e.message, code: e.code }; }
  finally { await db.exec("reset role"); }
}
function check(name, ok, detail) { if (ok) pass++; else fail++; console.log(`${ok ? "✅" : "❌"} ${name}${ok ? "" : "  →  " + JSON.stringify(detail)}`); }

let r;
r = await db.query("select count(*)::int n from public.profiles"); check("trigger + backfill create 4 profiles", r.rows[0].n === 4, r.rows);
await db.exec(`delete from public.profiles where id='${EARLY}'`);
r = await as(EARLY, `select public.ensure_profile()`); check("ensure_profile recreates a missing profile", !r.error, r);
r = await as(EARLY, `update public.profiles set display_name='Early', avatar_emoji='🐸' where id='${EARLY}' returning id`); check("early user can save profile", r.rows?.length === 1, r);
r = await as(EARLY, `select display_name from public.profiles where id='${EARLY}'`); check("early user reads saved name", r.rows?.[0]?.display_name === "Early", r);

r = await as(A, `update public.profiles set display_name='Ana', avatar_emoji='🦊' where id='${A}' returning id`); check("A updates own profile", r.rows?.length === 1, r);
r = await as(B, `update public.profiles set display_name='Bo' where id='${B}' returning id`); check("B updates own profile", r.rows?.length === 1, r);
r = await as(C, `update public.profiles set display_name='hacked' where id='${A}' returning id`); check("C cannot update A's profile", r.rows?.length === 0, r);
r = await as(A, `update public.profiles set id='${C}' where id='${A}'`); check("A cannot change own id (column grant)", !!r.error, r);

r = await as(A, `select * from public.create_club('Couch Potatoes', '🥔')`); check("A creates club", r.rows?.length === 1, r);
const club = r.rows[0];
check("invite code format", /^[A-HJ-NP-Z2-9]{6}$/.test(club.invite_code), club.invite_code);
r = await as(A, `select role from public.club_members where club_id='${club.id}'`); check("A is owner", r.rows?.[0]?.role === "owner", r);

r = await as(C, `select * from public.clubs`); check("C sees no clubs", r.rows?.length === 0, r);
r = await as(C, `insert into public.clubs (name, emoji, invite_code, created_by) values ('x','🍿','ABCDEF','${C}')`); check("C cannot insert club directly", !!r.error, r);
r = await as(C, `insert into public.club_members (club_id, user_id) values ('${club.id}','${C}')`); check("C cannot self-insert membership", !!r.error, r);
r = await as(C, `select * from public.preview_club('${club.invite_code.toLowerCase()}')`); check("C can preview by code (case-insensitive)", r.rows?.[0]?.name === "Couch Potatoes" && Number(r.rows[0].member_count) === 1, r);
r = await as(null, `select * from public.preview_club('${club.invite_code}')`); check("anon cannot preview", !!r.error || r.rows?.length === 0, r);
r = await as(B, `select public.join_club('ZZZZZZ')`); check("bad code → P0002", r.code === "P0002", r);

r = await as(B, `select public.join_club(' ${club.invite_code.toLowerCase()} ')`); check("B joins with code", r.rows?.[0]?.join_club === club.id, r);
r = await as(B, `select public.join_club('${club.invite_code}')`); check("joining twice is harmless", r.rows?.[0]?.join_club === club.id, r);
r = await as(B, `select display_name from public.profiles order by display_name`); check("B sees self + A", JSON.stringify(r.rows?.map(x => x.display_name)) === '["Ana","Bo"]', r);
r = await as(C, `select id from public.profiles`); check("C sees only self", r.rows?.length === 1 && r.rows[0].id === C, r);
r = await as(C, `select * from public.club_members`); check("C sees no memberships", r.rows?.length === 0, r);
r = await as(B, `select c.name, (select count(*) from public.club_members m where m.club_id=c.id)::int n from public.clubs c`); check("B sees club with 2 members", r.rows?.[0]?.n === 2, r);

r = await as(B, `update public.clubs set name='Mine now' where id='${club.id}' returning id`); check("B (member) cannot rename club", r.rows?.length === 0, r);
r = await as(B, `update public.club_members set role='owner' where user_id='${B}'`); check("B cannot promote self", !!r.error, r);
r = await as(B, `update public.clubs set invite_code='AAAAAA' where id='${club.id}'`); check("invite code not updatable", !!r.error, r);
r = await as(A, `update public.clubs set name='Couch Potatoes 2' where id='${club.id}' returning id`); check("A (owner) renames club", r.rows?.length === 1, r);
r = await as(B, `delete from public.club_members where user_id='${A}' returning user_id`); check("B cannot kick A", r.rows?.length === 0, r);
r = await as(C, `delete from public.clubs where id='${club.id}' returning id`); check("C cannot delete club", r.rows?.length === 0, r);
r = await as(null, `select * from public.profiles`); check("anon cannot read profiles", !!r.error, r);
r = await as(null, `select public.join_club('${club.invite_code}')`); check("anon cannot join", !!r.error, r);
r = await as(B, `delete from public.club_members where user_id='${B}' returning user_id`); check("B can leave", r.rows?.length === 1, r);
r = await as(B, `select * from public.clubs`); check("B no longer sees club", r.rows?.length === 0, r);
r = await as(B, `select id from public.profiles where id='${A}'`); check("B no longer sees A's profile", r.rows?.length === 0, r);

// ── 0003 shows ───────────────────────────────────────────────
const club2 = (await as(A, `select * from public.create_club('Show Club', '📺')`)).rows[0];
await as(B, `select public.join_club('${club2.invite_code}')`);
r = await as(A, `insert into public.shows (tmdb_id, name) values (1, 'Fake')`); check("users cannot write the TMDB cache", !!r.error, r);
r = await as("service", `insert into public.shows (tmdb_id, name, number_of_seasons) values (95396, 'Severance', 2) on conflict (tmdb_id) do update set name = excluded.name returning tmdb_id`); check("server (service_role) writes shows", r.rows?.length === 1, r);
r = await as("service", `insert into public.seasons (tmdb_id, season_number, name, episode_count) values (95396, 0, 'Specials', 1), (95396, 1, 'Season 1', 2)`); check("server writes seasons (incl. specials)", !r.error, r);
r = await as("service", `insert into public.episodes (tmdb_id, season_number, episode_number, name) values (95396, 1, 1, 'Good News About Hell'), (95396, 1, 2, 'Half Loop'), (95396, 0, 1, 'Main Title')`); check("server writes episodes", !r.error, r);
r = await as("service", `insert into public.episodes (tmdb_id, season_number, episode_number, name) values (95396, 9, 1, 'orphan')`); check("episode needs an existing season", !!r.error, r);
r = await as(C, `select name from public.episodes where tmdb_id = 95396 and season_number = 1 order by episode_number`); check("any signed-in user reads episodes", r.rows?.map(x => x.name).join("|") === "Good News About Hell|Half Loop", r);
r = await as(null, `select * from public.shows`); check("anon cannot read shows", !!r.error, r);
r = await as(A, `insert into public.club_shows (club_id, tmdb_id, added_by) values ('${club2.id}', 95396, '${A}') returning id`); check("member adds show to club", r.rows?.length === 1, r);
r = await as(B, `insert into public.club_shows (club_id, tmdb_id, added_by) values ('${club2.id}', 95396, '${B}')`); check("duplicate add → unique violation", r.code === "23505", r);
r = await as(B, `insert into public.club_shows (club_id, tmdb_id, added_by) values ('${club2.id}', 95396, '${A}')`); check("cannot add as someone else", !!r.error, r);
r = await as(C, `insert into public.club_shows (club_id, tmdb_id, added_by) values ('${club2.id}', 95396, '${C}')`); check("non-member cannot add show", !!r.error, r);
r = await as(B, `select s.name from public.club_shows cs join public.shows s using (tmdb_id) where cs.club_id = '${club2.id}'`); check("member sees club's shows", r.rows?.[0]?.name === "Severance", r);
r = await as(C, `select * from public.club_shows`); check("non-member sees no club shows", r.rows?.length === 0, r);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
