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
for (const f of migrations) {
  if (f.startsWith("0005")) {
    await db.exec(`
      insert into public.shows (tmdb_id, name) values (1399, 'Seed Show');
      insert into public.seasons (tmdb_id, season_number) values (1399, 1);
      insert into public.episodes (tmdb_id, season_number, episode_number) values (1399, 1, 1), (1399, 1, 2);
      insert into public.episode_watches (user_id, tmdb_id, season_number, episode_number, rating, review)
        values ('${EARLY}', 1399, 1, 1, 5, 'Old review'), ('${EARLY}', 1399, 1, 2, null, null);`);
  }
  await db.exec(readFileSync(new URL(f, dir), "utf8"));
}

// 0010 moved the early user's emoji avatar onto an illustration, and new profiles default to one.
{
  const r = await db.query(`select avatar_emoji from public.profiles where id = '${EARLY}'`);
  if (r.rows[0]?.avatar_emoji !== "retro-tv") throw new Error(`0010 didn't remap the early avatar: ${JSON.stringify(r.rows)}`);
}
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
// 0005 migrated the rated watch seeded above (checked now, before the EARLY profile reset below).
r = await db.query(`select rating, review from public.episode_reviews where user_id = '${EARLY}' and tmdb_id = 1399`);
check("0005 carries 0004 ratings/reviews over (and skips blank ones)", r.rows.length === 1 && r.rows[0].rating === 5 && r.rows[0].review === "Old review", r.rows);
r = await db.query(`select count(*)::int n from public.episode_watches where user_id = '${EARLY}'`);
check("0005 keeps every watch", r.rows[0].n === 2, r.rows);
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

// ── 0004 + 0005 episode watches, club progress, gated reviews ─
// club2 = A + B, watching 95396 (Severance). C is in no club with them.
const LOG = (s, e, watched, rating, review) =>
  `select public.log_episode(95396, ${s}, ${e}, ${watched}, ${rating ?? "null"}::smallint, ${review == null ? "null" : `'${review}'`})`;
const REVIEWS = `select user_id, season_number, episode_number, rating, review from public.episode_reviews where tmdb_id = 95396 order by user_id`;
const HIDDEN = (club) => `select * from public.club_hidden_review_counts('${club}', 95396)`;

r = await as(A, LOG(1, 1, true, 4, "Loved it")); check("A logs S1E1 with a rating + review", !r.error, r);
r = await as(A, LOG(1, 1, true, 4, "Loved it, again")); check("re-logging updates in place", !r.error, r);
r = await as(A, `select count(*)::int n from public.episode_reviews where user_id = '${A}'`); check("still one review row", r.rows?.[0]?.n === 1, r);
r = await as(A, REVIEWS); check("A reads own review", r.rows?.[0]?.review === "Loved it, again", r);
r = await as(A, LOG(1, 1, true, 6, null)); check("rating must be 1–5", !!r.error, r);
r = await as(A, LOG(1, 9, true, null, null)); check("can't log an episode that doesn't exist", !!r.error, r);
r = await as(A, `insert into public.episode_reviews (user_id, tmdb_id, season_number, episode_number, rating) values ('${A}', 95396, 1, 2, 3)`);
check("can't review an episode you haven't watched", !!r.error, r);
r = await as(B, `insert into public.episode_watches (user_id, tmdb_id, season_number, episode_number) values ('${A}', 95396, 1, 2)`);
check("B cannot log as A", !!r.error, r);

r = await as(B, `select user_id from public.episode_watches where tmdb_id = 95396`); check("clubmate B sees A's progress", r.rows?.length === 1 && r.rows[0].user_id === A, r);
r = await as(C, `select * from public.episode_watches where tmdb_id = 95396`); check("non-clubmate C sees no progress", r.rows?.length === 0, r);
r = await as(B, REVIEWS); check("B can't receive A's review before watching S1E1", r.rows?.length === 0, r);
r = await as(B, HIDDEN(club2.id)); check("B is told 1 review is hidden on S1E1", r.rows?.length === 1 && r.rows[0].season_number === 1 && r.rows[0].episode_number === 1 && r.rows[0].hidden === 1, r);
r = await as(C, HIDDEN(club2.id)); check("non-member gets no hidden counts", r.rows?.length === 0, r);

r = await as(B, LOG(1, 2, true, null, null)); check("B logs S1E2", !r.error, r);
r = await as(B, REVIEWS); check("watching a different episode doesn't unlock S1E1", r.rows?.length === 0, r);
r = await as(B, LOG(1, 1, true, null, null)); check("B logs S1E1 (no review)", !r.error, r);
r = await as(B, REVIEWS); check("B now receives A's S1E1 review", r.rows?.length === 1 && r.rows[0].user_id === A && r.rows[0].rating === 4, r);
r = await as(B, HIDDEN(club2.id)); check("nothing hidden for B any more", r.rows?.length === 0, r);
r = await as(C, REVIEWS); check("C still can't read A's review", r.rows?.length === 0, r);
r = await as(B, `update public.episode_reviews set rating = 1 returning user_id`); check("B cannot edit A's review", r.rows?.length === 0, r);
r = await as(B, `delete from public.episode_reviews returning user_id`); check("B cannot delete A's review", r.rows?.length === 0, r);
r = await as(B, `delete from public.episode_watches where user_id = '${A}' returning user_id`); check("B cannot delete A's watches", r.rows?.length === 0, r);
r = await as(null, `select * from public.episode_watches`); check("anon cannot read watches", !!r.error, r);
r = await as(null, `select * from public.episode_reviews`); check("anon cannot read reviews", !!r.error, r);
r = await as(null, LOG(1, 1, true, null, null)); check("anon cannot log", !!r.error, r);

r = await as(B, LOG(1, 1, false, null, null)); check("B unmarks S1E1", !r.error, r);
r = await as(B, REVIEWS); check("…and A's review locks again", r.rows?.length === 0, r);
r = await as(A, LOG(1, 1, true, null, "")); check("A clears rating + review but stays watched", !r.error, r);
r = await as(A, `select (select count(*) from public.episode_reviews where user_id = '${A}')::int reviews, (select count(*) from public.episode_watches where user_id = '${A}')::int watches`);
check("blank review deletes the review row, keeps the watch", r.rows?.[0]?.reviews === 0 && r.rows[0].watches === 1, r);
r = await as(B, `select public.can_listen_to_club_topic('club:${club2.id}:show:95396') ok`); check("member may listen to their club's show channel", r.rows?.[0]?.ok === true, r);
r = await as(C, `select public.can_listen_to_club_topic('club:${club2.id}:show:95396') ok`); check("non-member may not", r.rows?.[0]?.ok === false, r);
r = await as(B, `select public.can_listen_to_club_topic('club:not-a-uuid:show:1') ok`); check("malformed topic is refused", r.rows?.[0]?.ok === false, r);
r = await as(A, LOG(1, 1, true, 3, null)); await as(A, LOG(1, 1, false, null, null));
r = await as(A, `select count(*)::int n from public.episode_reviews where user_id = '${A}'`); check("unmarking deletes your review too", r.rows?.[0]?.n === 0, r);

// ── 0006 taste data for the AI + saved recommendations ───────
await as(A, LOG(1, 2, true, 5, "Shared ep"));     // A and B have both logged S1E2 → unlocked for the club
await as(A, LOG(1, 1, true, 2, "Secret twist"));  // only A has logged S1E1 → locked for B
await as(B, LOG(1, 2, true, 4, null));
r = await as(B, `select public.club_taste_data('${club2.id}') d`);
const taste = r.rows?.[0]?.d;
check("taste data lists both members", taste?.members?.length === 2, r);
const sev = taste?.shows?.find((x) => x.tmdb_id === 95396);
const aStats = sev?.members?.find((m) => m.id === A);
check("per-show averages, not per-episode ratings", Number(aStats?.avg_rating) === 3.5 && aStats?.episodes_rated === 2 && aStats?.episodes_watched === 2, sev);
const texts = (taste?.snippets ?? []).map((x) => x.text);
check("snippets include reviews everyone has unlocked", texts.includes("Shared ep"), taste?.snippets);
check("snippets never include locked reviews", !texts.includes("Secret twist"), taste?.snippets);
r = await as(C, `select public.club_taste_data('${club2.id}') d`); check("non-member gets no taste data", r.rows?.[0]?.d === null, r);
r = await as(null, `select public.club_taste_data('${club2.id}')`); check("anon cannot call taste data", !!r.error, r);

r = await as(B, `insert into public.club_recommendations (club_id, result, model) values ('${club2.id}', '{}', 'fake')`); check("members cannot write AI results", !!r.error, r);
r = await as("service", `insert into public.club_recommendations (club_id, result, model) values ('${club2.id}', '{"summary":"x"}', 'claude-haiku-5-5')`); check("server writes AI results", !r.error, r);
r = await as(B, `select model from public.club_recommendations`); check("members read their club's result", r.rows?.[0]?.model === "claude-haiku-5-5", r);
r = await as(C, `select * from public.club_recommendations`); check("non-members can't", r.rows?.length === 0, r);
r = await as(B, `update public.club_recommendations set result = '{}' returning club_id`); check("members cannot edit AI results", !!r.error || r.rows?.length === 0, r);

// ── 0007 catch me up ─────────────────────────────────────────
await as("service", `insert into public.seasons (tmdb_id, season_number, name, episode_count) values (95396, 2, 'Season 2', 2)`);
await as("service", `insert into public.episodes (tmdb_id, season_number, episode_number, name) values (95396, 2, 1, 'Hello, Ms. Cobel'), (95396, 2, 2, 'Goodbye, Mrs. Selvig')`);
// B so far: S1E2 rated 4. A: S1E1 (rated, "Secret twist") and S1E2.
r = await as(B, `select public.catch_up_to(95396, 2, 1) res`);
const batch = r.rows?.[0]?.res;
check("catch-up adds only the missing episodes up to S2E1", batch?.added === 2, r);
r = await as(B, `select season_number s, episode_number e, catch_up_batch is not null tagged from public.episode_watches where user_id = '${B}' order by 1, 2`);
check("specials skipped; S1E1 + S2E1 tagged; S1E2 untouched", JSON.stringify(r.rows?.map((x) => [x.s, x.e, x.tagged])) === "[[1,1,true],[1,2,false],[2,1,true]]", r);
r = await as(B, `select rating from public.episode_reviews where user_id = '${B}' and season_number = 1 and episode_number = 2`);
check("catch-up never overwrites an existing rating", r.rows?.[0]?.rating === 4, r);
r = await as(B, `select count(*)::int n from public.episode_reviews where user_id = '${B}'`);
check("catch-up creates no ratings or reviews", r.rows?.[0]?.n === 1, r);
r = await as(B, `select review from public.episode_reviews where user_id = '${A}' and season_number = 1 and episode_number = 1`);
check("caught-up episodes unlock clubmates' reviews", r.rows?.[0]?.review === "Secret twist", r);
r = await as(B, `select public.catch_up_to(95396, 0, 1)`); check("can't catch up to a special", !!r.error, r);
r = await as(B, `select public.catch_up_to(95396, 9, 9)`); check("can't catch up to a missing episode", !!r.error, r);
r = await as(null, `select public.catch_up_to(95396, 1, 1)`); check("anon cannot catch up", !!r.error, r);

await as(B, LOG(2, 1, true, 5, null)); // B rates a caught-up episode → it's theirs now
r = await as(A, `select public.undo_catch_up('${batch?.batch_id}') n`); check("someone else's undo removes nothing", r.rows?.[0]?.n === 0, r);
r = await as(B, `select public.undo_catch_up('${batch?.batch_id}') n`); check("undo removes only unrated batch rows", r.rows?.[0]?.n === 1, r);
r = await as(B, `select season_number s, episode_number e from public.episode_watches where user_id = '${B}' order by 1, 2`);
check("rated and earlier-logged episodes survive undo", JSON.stringify(r.rows?.map((x) => [x.s, x.e])) === "[[1,2],[2,1]]", r);
r = await as(B, `select count(*)::int n from public.episode_reviews where user_id = '${A}' and season_number = 1 and episode_number = 1`);
check("undo locks those reviews again", r.rows?.[0]?.n === 0, r);

// ── 0008 archive (remove) club shows ─────────────────────────
// club2: A is host and added Severance (95396). B adds the seed show (1399).
await as(B, `insert into public.club_shows (club_id, tmdb_id, added_by) values ('${club2.id}', 1399, '${B}')`);
const ARCHIVE = (tmdb) => `update public.club_shows set archived_at = now() where club_id = '${club2.id}' and tmdb_id = ${tmdb} and archived_at is null returning archived_by`;
const RESTORE = (tmdb) => `update public.club_shows set archived_at = null where club_id = '${club2.id}' and tmdb_id = ${tmdb} returning archived_by`;
r = await as(B, ARCHIVE(95396)); check("member can't remove a show someone else added", !!r.error || r.rows?.length === 0, r);
r = await as(C, ARCHIVE(1399)); check("non-member can't remove shows", !!r.error || r.rows?.length === 0, r);
r = await as(B, `update public.club_shows set archived_at = now(), archived_by = '${A}' where club_id = '${club2.id}' and tmdb_id = 1399 returning archived_by`);
check("the member who added a show can remove it, stamped as themselves", r.rows?.[0]?.archived_by === B, r);
r = await as(B, RESTORE(1399)); check("only the host can restore", !!r.error || r.rows?.length === 0, r);
r = await as(A, RESTORE(1399)); check("host restores (stamp cleared)", r.rows?.length === 1 && r.rows[0].archived_by === null, r);
r = await as(A, ARCHIVE(95396)); check("host can remove any show", r.rows?.[0]?.archived_by === A, r);
r = await as(B, `select review from public.episode_reviews where user_id = '${A}' and tmdb_id = 95396 and season_number = 1 and episode_number = 2`);
check("archiving keeps logs, ratings and unlocked reviews", r.rows?.[0]?.review === "Shared ep", r);
r = await as(B, `select archived_at is not null archived from public.club_shows where club_id = '${club2.id}' and tmdb_id = 95396`);
check("members still see archived shows (for the shelf)", r.rows?.[0]?.archived === true, r);
r = await as(B, `update public.club_shows set added_by = '${B}' where club_id = '${club2.id}' and tmdb_id = 95396`); check("nobody can rewrite who added a show", !!r.error, r);
r = await as(A, `delete from public.club_shows where club_id = '${club2.id}' returning tmdb_id`); check("shows can't be deleted, only archived", !!r.error || r.rows?.length === 0, r);

// ── 0011 show mixtapes ───────────────────────────────────────
// club2 = A (host) + B, with Severance (95396) on the bill. C is in no club with them.
const TAPE = (club, tmdb, title, remix = false) =>
  `insert into public.show_mixtapes (club_id, tmdb_id, title, tagline, tracks, input_hash, model, remix, created_by)
   values ('${club}', ${tmdb}, '${title}', 'A tagline', '[]', 'hash1', 'claude-haiku-5-5', ${remix}, '${A}') returning id`;
r = await as(B, TAPE(club2.id, 95396, "Fake tape")); check("members cannot write mixtapes", !!r.error, r);
r = await as(C, TAPE(club2.id, 95396, "Fake tape")); check("non-members cannot write mixtapes", !!r.error, r);
r = await as("service", TAPE(club2.id, 95396, "Tape one")); check("server writes a mixtape", r.rows?.length === 1, r);
r = await as("service", TAPE(club2.id, 95396, "Tape two", true)); check("server keeps older tapes (append-only history)", r.rows?.length === 1, r);
r = await as("service", TAPE(club2.id, 4242, "Not on the bill")); check("a tape needs the show to be in that club", !!r.error, r);
r = await as("service", `insert into public.show_mixtapes (club_id, tmdb_id, title, tagline, tracks, input_hash, model) values ('${club2.id}', 95396, 'x', 'y', '{}', 'h', 'm')`);
check("tracks must be a JSON array", !!r.error, r);
r = await as(B, `select title from public.show_mixtapes where club_id = '${club2.id}' and tmdb_id = 95396 order by created_at desc, title desc`);
check("members read their club's tapes, newest first", r.rows?.length === 2, r);
r = await as(C, `select * from public.show_mixtapes`); check("non-members can't read any tape", r.rows?.length === 0, r);
r = await as(null, `select * from public.show_mixtapes`); check("anon cannot read tapes", !!r.error, r);
r = await as(B, `update public.show_mixtapes set title = 'edited' returning id`); check("members cannot edit tapes", !!r.error || r.rows?.length === 0, r);
r = await as(A, `delete from public.show_mixtapes returning id`); check("even the host cannot delete tapes", !!r.error || r.rows?.length === 0, r);

// ── 0012 delete account ──────────────────────────────────────
// State now: `club` has only A (host). `club2` has A (host, joined first) + B; A added Severance to it,
// B added the seed show. A and B both have logs + reviews on Severance; A made the mixtapes above.
r = await as(A, `select public.delete_account('${A}')`); check("users can't call delete_account directly", !!r.error, r);
r = await as(B, `select public.delete_account('${A}')`); check("…nor delete someone else", !!r.error, r);
const bLogsBefore = (await db.query(`select count(*)::int n from public.episode_watches where user_id = '${B}'`)).rows[0].n;
const bReviewsBefore = (await db.query(`select count(*)::int n from public.episode_reviews where user_id = '${B}'`)).rows[0].n;

r = await as("service", `select public.delete_account('${A}')`); check("server deletes A's account", !r.error, r);
r = await db.query(`select (select count(*) from auth.users where id = '${A}')::int u, (select count(*) from public.profiles where id = '${A}')::int p`);
check("auth user and profile are gone", r.rows[0].u === 0 && r.rows[0].p === 0, r.rows);
r = await db.query(`select (select count(*) from public.episode_watches where user_id = '${A}')::int w, (select count(*) from public.episode_reviews where user_id = '${A}')::int rv, (select count(*) from public.club_members where user_id = '${A}')::int m`);
check("A's logs, reviews and memberships are gone", r.rows[0].w === 0 && r.rows[0].rv === 0 && r.rows[0].m === 0, r.rows);
r = await db.query(`select count(*)::int n from public.clubs where id = '${club.id}'`); check("a club A was alone in is deleted", r.rows[0].n === 0, r.rows);
r = await as(B, `select c.created_by, m.role from public.clubs c join public.club_members m on m.club_id = c.id and m.user_id = '${B}' where c.id = '${club2.id}'`);
check("a shared club survives and B becomes host", r.rows?.[0]?.role === "owner" && r.rows[0].created_by === null, r);
r = await as(B, `select tmdb_id, added_by from public.club_shows where club_id = '${club2.id}' order by tmdb_id`);
check("shows A added stay on the bill (credited to nobody); B's keep B", JSON.stringify(r.rows?.map((x) => [x.tmdb_id, x.added_by])) === JSON.stringify([[1399, B], [95396, null]]), r);
r = await db.query(`select (select count(*) from public.episode_watches where user_id = '${B}')::int w, (select count(*) from public.episode_reviews where user_id = '${B}')::int rv`);
check("B's logs and reviews are untouched", r.rows[0].w === bLogsBefore && r.rows[0].rv === bReviewsBefore, { before: [bLogsBefore, bReviewsBefore], after: r.rows });
r = await as(B, `select count(*)::int n, count(created_by)::int credited from public.show_mixtapes where club_id = '${club2.id}'`);
check("the club keeps A's mixtapes (uncredited)", r.rows?.[0]?.n === 2 && r.rows[0].credited === 0, r);
r = await as(B, `update public.club_shows set archived_at = null where club_id = '${club2.id}' and tmdb_id = 95396 returning tmdb_id`);
check("new host B can restore shows", r.rows?.length === 1, r);
await as(B, `update public.club_shows set archived_at = now() where club_id = '${club2.id}' and tmdb_id = 95396`);
r = await as(B, `update public.club_shows set archived_by = null where club_id = '${club2.id}' and tmdb_id = 95396 returning archived_by`);
check("signed-in users still can't erase who removed a show", r.rows?.[0]?.archived_by === B, r);
r = await as("service", `select public.delete_account('${C}')`); check("deleting someone in no clubs works", !r.error, r);

// ── 0013 finished vs. dropped ────────────────────────────────
// club2 now: B is host. Severance (95396) is shelved (no reason given → dropped); the seed show 1399 is on the bill.
r = await as(B, `select shelf_reason, finished_season from public.club_shows where club_id = '${club2.id}' and tmdb_id = 95396`);
check("shelving without a reason counts as dropped", r.rows?.[0]?.shelf_reason === "dropped" && r.rows[0].finished_season === null, r);
r = await as(B, `update public.club_shows set shelf_reason = 'finished' where club_id = '${club2.id}' and tmdb_id = 95396 returning shelf_reason`);
check("the reason can't be rewritten while it's on the shelf", r.rows?.[0]?.shelf_reason === "dropped", r);
await db.exec(`update public.episodes set air_date = '2020-01-01' where tmdb_id = 1399`);
await db.exec(`insert into public.seasons (tmdb_id, season_number) values (1399, 2) on conflict do nothing;
  insert into public.episodes (tmdb_id, season_number, episode_number, air_date) values (1399, 2, 1, '2999-01-01') on conflict do nothing`);
r = await as(B, `update public.club_shows set archived_at = now(), shelf_reason = 'finished', finished_season = 9 where club_id = '${club2.id}' and tmdb_id = 1399`);
check("users can't set the finished season themselves", !!r.error, r);
r = await as(B, `update public.club_shows set archived_at = now(), shelf_reason = 'finished' where club_id = '${club2.id}' and tmdb_id = 1399 returning shelf_reason, finished_season`);
check("finishing records the last season that has aired (not upcoming ones)", r.rows?.[0]?.shelf_reason === "finished" && r.rows[0].finished_season === 1, r);
r = await as(B, `update public.club_shows set archived_at = null where club_id = '${club2.id}' and tmdb_id = 1399 returning shelf_reason, finished_season`);
check("restoring clears the reason and season", r.rows?.[0]?.shelf_reason === null && r.rows[0].finished_season === null, r);
r = await as(B, `update public.club_shows set shelf_reason = 'finished' where club_id = '${club2.id}' and tmdb_id = 1399 returning shelf_reason`);
check("a show on the bill can't carry a reason", r.rows?.[0]?.shelf_reason === null, r);
r = await as(B, `update public.club_shows set archived_at = now(), shelf_reason = 'bored' where club_id = '${club2.id}' and tmdb_id = 1399`);
check("only 'finished' or 'dropped' are allowed", !!r.error, r);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
