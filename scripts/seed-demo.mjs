// Episode Club · demo seed
// Resets Lilly + Jackson's "Sunday Night Club" to a known demo state. Safe to re-run.
//
//   npm run seed:demo             → prints the plan, asks you to type "yes", then applies it
//   npm run seed:demo -- --dry-run → prints the plan and exits without writing anything
//   npm run seed:demo -- --yes     → applies without the prompt (still prints the plan first)
//
// Scope: it only touches these two users' profiles, this one club, its club_shows rows, the two users'
// episode logs for the 3 demo shows, this club's cached AI results, and this club's mixtapes for the 3 demo
// shows (Severance gets a fixed, pre-made tape: no API calls). It never deletes or changes anything else.

import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline/promises";
import { SEVERANCE_MIXTAPE } from "./demo-mixtape.mjs";

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const AUTO_YES = args.has("--yes");

// ─── Demo definition ────────────────────────────────────────────────────────

const LILLY_NAMES = ["Lilly", "Test User 1", "Lilly Press"];
const JACKSON_NAMES = ["Jackson", "Test User 2"];
const CLUB_NAME = "Sunday Night Club";

const SHOWS = [
  { tmdbId: 1104, name: "Mad Men" },
  { tmdbId: 95396, name: "Severance" },
  { tmdbId: 1398, name: "The Sopranos" },
];
const [MAD_MEN, SEVERANCE, SOPRANOS] = SHOWS;

// hoursAgo spreads the logs over the past ~5 days, interleaved, so the activity feed reads naturally.
// Ordered oldest → newest. `who` is "L" (Lilly) or "J" (Jackson).
const LOGS = [
  { show: MAD_MEN, ep: 1, who: "L", hoursAgo: 118.3, rating: 5, review: "That final pitch scene. I'm hooked." },
  { show: MAD_MEN, ep: 1, who: "J", hoursAgo: 116.6, rating: 4, review: "Slow start, but the ending got me." },
  { show: SEVERANCE, ep: 1, who: "J", hoursAgo: 98.2, rating: 5, review: "Obsessed already." },
  { show: SEVERANCE, ep: 1, who: "L", hoursAgo: 95.4, rating: 4, review: "Office horror and I'm into it." },
  { show: MAD_MEN, ep: 2, who: "L", hoursAgo: 74.1, rating: 4, review: "Peggy's first week is painful to watch." },
  { show: MAD_MEN, ep: 2, who: "J", hoursAgo: 72.5, rating: 2, review: "Needed way more Don." },
  { show: SEVERANCE, ep: 2, who: "J", hoursAgo: 70.8, rating: 4, review: null },
  { show: SEVERANCE, ep: 2, who: "L", hoursAgo: 50.3, rating: 3, review: null },
  { show: SEVERANCE, ep: 3, who: "J", hoursAgo: 48.7, rating: 5, review: "Okay, THIS is where it gets good." },
  { show: MAD_MEN, ep: 3, who: "J", hoursAgo: 27.4, rating: 5, review: "Best one yet. That ending?!" },
  { show: MAD_MEN, ep: 3, who: "L", hoursAgo: 25.2, rating: 3, review: "The birthday party was a lot." },
  { show: SEVERANCE, ep: 4, who: "J", hoursAgo: 22.6, rating: 4, review: null },
  { show: SEVERANCE, ep: 5, who: "J", hoursAgo: 3.1, rating: 4, review: "Can't stop thinking about this one." },
];
const ADDED_HOURS_AGO = 130; // shows newly added to the bill are backdated to before the first log
const DISCUSSION_TO_CLEAR = { show: MAD_MEN, season: 1, ep: 3 };
const MIXTAPE_HOURS_AGO = 20; // Lilly made the Severance tape yesterday; Mad Men and The Sopranos start blank

// ─── Helpers ────────────────────────────────────────────────────────────────

function fail(message) {
  console.error(`\n✖ ${message}\nNothing was changed.`);
  process.exit(1);
}

function must({ data, error }, what) {
  if (error) throw new Error(`${what}: ${error.message}${error.code ? ` (${error.code})` : ""}`);
  return data;
}

const isoHoursAgo = (h, now) => new Date(now - h * 3600_000).toISOString();
const ago = (h) => (h >= 24 ? `${Math.round(h / 24)}d ago` : `${Math.round(h)}h ago`);
const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

// ─── Connect ────────────────────────────────────────────────────────────────

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.local.");
const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

// ─── Find the two users and the club (read-only) ────────────────────────────

async function resolveTargets() {
  const jacksons = must(
    await db.from("profiles").select("id, display_name").in("display_name", JACKSON_NAMES),
    "Looking up Jackson",
  );
  if (jacksons.length !== 1) {
    fail(`Expected exactly one profile named ${JACKSON_NAMES.map((n) => `"${n}"`).join(" or ")}, found ${jacksons.length}.`);
  }
  const jackson = jacksons[0];

  // Lilly = the host of a club Jackson is in, with one of Lilly's known names.
  const memberships = must(
    await db
      .from("club_members")
      .select("club_id, clubs(id, name, club_members(user_id, role, profiles(id, display_name)))")
      .eq("user_id", jackson.id),
    "Looking up Jackson's clubs",
  );
  const matches = memberships
    .map((m) => m.clubs)
    .filter(Boolean)
    .map((club) => ({ club, host: club.club_members.find((cm) => cm.role === "owner")?.profiles }))
    .filter(({ host }) => host && LILLY_NAMES.includes(host.display_name));

  if (matches.length !== 1) {
    fail(
      `Expected exactly one club hosted by ${LILLY_NAMES.map((n) => `"${n}"`).join(" / ")} that Jackson is in, found ${matches.length}.`,
    );
  }
  const { club, host: lilly } = matches[0];
  return { lilly, jackson, club, memberCount: club.club_members.length };
}

// ─── Build the plan (read-only) ─────────────────────────────────────────────

async function buildPlan() {
  const { lilly, jackson, club, memberCount } = await resolveTargets();
  const userIds = [lilly.id, jackson.id];
  const showIds = SHOWS.map((s) => s.tmdbId);

  // The 3 shows and the episodes we log must already be in the TMDB cache (we never write to it).
  const cachedShows = must(await db.from("shows").select("tmdb_id, name").in("tmdb_id", showIds), "Checking shows");
  for (const s of SHOWS) {
    const row = cachedShows.find((r) => r.tmdb_id === s.tmdbId);
    if (!row) fail(`${s.name} (TMDB ${s.tmdbId}) isn't in the shows cache. Add it to any club in the app once, then re-run.`);
    if (row.name !== s.name) fail(`TMDB ${s.tmdbId} is cached as "${row.name}", expected "${s.name}".`);
  }
  for (const s of SHOWS) {
    const needed = [...new Set(LOGS.filter((l) => l.show === s).map((l) => l.ep))];
    const eps = must(
      await db.from("episodes").select("episode_number").eq("tmdb_id", s.tmdbId).eq("season_number", 1),
      `Checking ${s.name} episodes`,
    ).map((e) => e.episode_number);
    const missing = needed.filter((n) => !eps.includes(n));
    if (missing.length) fail(`${s.name} S1 is missing episode(s) ${missing.join(", ")} in the cache.`);
    if (!eps.length) fail(`${s.name} has no Season 1 episodes cached.`);
  }

  const clubShows = must(
    await db.from("club_shows").select("tmdb_id, archived_at, shows(name)").eq("club_id", club.id),
    "Reading the club's shows",
  );
  const toAdd = SHOWS.filter((s) => !clubShows.some((cs) => cs.tmdb_id === s.tmdbId));
  const toRestore = SHOWS.filter((s) => clubShows.some((cs) => cs.tmdb_id === s.tmdbId && cs.archived_at));
  const toArchive = clubShows.filter((cs) => !showIds.includes(cs.tmdb_id) && !cs.archived_at);

  const existingWatches = must(
    await db
      .from("episode_watches")
      .select("user_id, tmdb_id, season_number, episode_number")
      .in("user_id", userIds)
      .in("tmdb_id", showIds),
    "Reading existing logs",
  );
  const existingReviews = must(
    await db.from("episode_reviews").select("user_id, tmdb_id").in("user_id", userIds).in("tmdb_id", showIds),
    "Reading existing reviews",
  );
  const discussion = must(
    await db
      .from("club_discussion_questions")
      .select("club_id")
      .eq("club_id", club.id)
      .eq("tmdb_id", DISCUSSION_TO_CLEAR.show.tmdbId)
      .eq("season_number", DISCUSSION_TO_CLEAR.season)
      .eq("episode_number", DISCUSSION_TO_CLEAR.ep),
    "Reading cached discussion questions",
  );
  const recommendation = must(
    await db.from("club_recommendations").select("club_id").eq("club_id", club.id),
    "Reading cached watch-next result",
  );

  const mixtapes = must(
    await db.from("show_mixtapes").select("tmdb_id, title").eq("club_id", club.id).in("tmdb_id", showIds),
    "Reading the club's mixtapes",
  );

  return {
    lilly, jackson, club, memberCount, userIds, showIds,
    toAdd, toRestore, toArchive, existingWatches, existingReviews,
    hasDiscussion: discussion.length > 0, hasRecommendation: recommendation.length > 0, mixtapes,
  };
}

function printPlan(p) {
  const name = (id) => (id === p.lilly.id ? "Lilly" : "Jackson");
  const line = (s) => console.log(`  ${s}`);
  console.log("\nDemo seed: here's what will change\n");

  console.log("Users");
  line(`Lilly    ${p.lilly.id}  ${p.lilly.display_name === "Lilly" ? "name already \"Lilly\"" : `rename "${p.lilly.display_name}" → "Lilly"`}`);
  line(`Jackson  ${p.jackson.id}  ${p.jackson.display_name === "Jackson" ? "name already \"Jackson\"" : `rename "${p.jackson.display_name}" → "Jackson"`}`);

  console.log("\nClub");
  line(`${p.club.id}  ${p.club.name === CLUB_NAME ? `name already "${CLUB_NAME}"` : `rename "${p.club.name}" → "${CLUB_NAME}"`}`);
  if (p.memberCount !== 2) {
    line(`⚠ This club has ${p.memberCount} members. Discussion questions only appear once EVERY member has logged an episode.`);
  }

  console.log("\nShows on the bill");
  for (const s of SHOWS) {
    const action = p.toAdd.includes(s) ? "add (added by Lilly)" : p.toRestore.includes(s) ? "restore from the shelf" : "already on the bill";
    line(`${s.name.padEnd(14)} ${action}`);
  }
  if (p.toArchive.length) {
    line(`Archive to "Watched together": ${p.toArchive.map((cs) => cs.shows?.name ?? `TMDB ${cs.tmdb_id}`).join(", ")}`);
  } else {
    line("No other shows to archive.");
  }

  console.log("\nEpisode logs (Lilly + Jackson, these 3 shows only)");
  if (p.existingWatches.length) {
    line(`Delete ${p.existingWatches.length} existing log(s) and ${p.existingReviews.length} rating/review(s):`);
    for (const s of SHOWS) {
      for (const uid of p.userIds) {
        const eps = p.existingWatches.filter((w) => w.tmdb_id === s.tmdbId && w.user_id === uid);
        if (eps.length) line(`  ${name(uid).padEnd(8)} ${s.name}: ${eps.map((w) => `S${w.season_number}E${w.episode_number}`).join(" ")}`);
      }
    }
  } else {
    line("No existing logs to delete.");
  }
  line(`Create ${LOGS.length} logs:`);
  for (const s of [MAD_MEN, SEVERANCE]) {
    for (const l of LOGS.filter((x) => x.show === s).sort((a, b) => a.ep - b.ep || a.who.localeCompare(b.who))) {
      const who = l.who === "L" ? "Lilly" : "Jackson";
      line(`  ${s.name.padEnd(10)} S1E${l.ep}  ${who.padEnd(8)} ${stars(l.rating)}  ${ago(l.hoursAgo).padStart(7)}  ${l.review ? `"${l.review}"` : "(no review)"}`);
    }
  }
  line(`  ${SOPRANOS.name}: no logs for either of them`);

  console.log("\nCached AI results for this club");
  line(`Mad Men S1E3 discussion questions: ${p.hasDiscussion ? "delete" : "none cached"}`);
  line(`"What should we watch next?":      ${p.hasRecommendation ? "delete" : "none cached"}`);

  console.log("\nMixtapes (Mad Men, Severance, The Sopranos)");
  if (p.mixtapes.length) {
    line(`Delete ${p.mixtapes.length} existing tape(s), remixes included:`);
    for (const s of SHOWS) {
      const tapes = p.mixtapes.filter((m) => m.tmdb_id === s.tmdbId);
      if (tapes.length) line(`  ${s.name.padEnd(14)} ${tapes.map((m) => `"${m.title}"`).join(", ")}`);
    }
  } else {
    line("No existing tapes to delete.");
  }
  line(`Add the saved Severance tape "${SEVERANCE_MIXTAPE.title}" (${SEVERANCE_MIXTAPE.tracks.length} songs), made by Lilly ${ago(MIXTAPE_HOURS_AGO)}`);
  line("Mad Men and The Sopranos: blank, so you can make one live");
  console.log("");
}

// ─── Apply ──────────────────────────────────────────────────────────────────

async function apply(p) {
  const now = Date.now();
  const step = (s) => console.log(`  ✓ ${s}`);

  if (p.lilly.display_name !== "Lilly") {
    must(await db.from("profiles").update({ display_name: "Lilly" }).eq("id", p.lilly.id), "Renaming Lilly");
    step(`Renamed "${p.lilly.display_name}" → "Lilly"`);
  }
  if (p.jackson.display_name !== "Jackson") {
    must(await db.from("profiles").update({ display_name: "Jackson" }).eq("id", p.jackson.id), "Renaming Jackson");
    step(`Renamed "${p.jackson.display_name}" → "Jackson"`);
  }
  if (p.club.name !== CLUB_NAME) {
    must(await db.from("clubs").update({ name: CLUB_NAME }).eq("id", p.club.id), "Renaming the club");
    step(`Renamed club → "${CLUB_NAME}"`);
  }

  if (p.toAdd.length) {
    must(
      await db.from("club_shows").insert(
        p.toAdd.map((s) => ({ club_id: p.club.id, tmdb_id: s.tmdbId, added_by: p.lilly.id, added_at: isoHoursAgo(ADDED_HOURS_AGO, now) })),
      ),
      "Adding shows",
    );
    step(`Added ${p.toAdd.map((s) => s.name).join(", ")}`);
  }
  for (const s of p.toRestore) {
    must(
      await db.from("club_shows").update({ archived_at: null }).eq("club_id", p.club.id).eq("tmdb_id", s.tmdbId),
      `Restoring ${s.name}`,
    );
    step(`Restored ${s.name}`);
  }
  for (const cs of p.toArchive) {
    must(
      await db
        .from("club_shows")
        .update({ archived_at: new Date(now).toISOString() }) // the DB trigger stamps the real time
        .eq("club_id", p.club.id)
        .eq("tmdb_id", cs.tmdb_id)
        .is("archived_at", null),
      `Archiving ${cs.shows?.name ?? cs.tmdb_id}`,
    );
    step(`Archived ${cs.shows?.name ?? `TMDB ${cs.tmdb_id}`}`);
  }

  // Ratings/reviews are deleted with their logs (on delete cascade).
  must(
    await db.from("episode_watches").delete().in("user_id", p.userIds).in("tmdb_id", p.showIds),
    "Clearing old logs",
  );
  step(`Cleared ${p.existingWatches.length} old log(s)`);

  const userId = (who) => (who === "L" ? p.lilly.id : p.jackson.id);
  const watches = LOGS.map((l) => {
    const at = isoHoursAgo(l.hoursAgo, now);
    return { user_id: userId(l.who), tmdb_id: l.show.tmdbId, season_number: 1, episode_number: l.ep, watched_at: at, updated_at: at };
  });
  must(await db.from("episode_watches").insert(watches), "Creating logs");
  const reviews = LOGS.map((l) => ({
    user_id: userId(l.who),
    tmdb_id: l.show.tmdbId,
    season_number: 1,
    episode_number: l.ep,
    rating: l.rating,
    review: l.review,
    updated_at: isoHoursAgo(l.hoursAgo - 0.05, now), // rated ~3 minutes after marking it watched
  }));
  must(await db.from("episode_reviews").insert(reviews), "Creating ratings and reviews");
  step(`Created ${watches.length} logs with ratings`);

  must(
    await db
      .from("club_discussion_questions")
      .delete()
      .eq("club_id", p.club.id)
      .eq("tmdb_id", DISCUSSION_TO_CLEAR.show.tmdbId)
      .eq("season_number", DISCUSSION_TO_CLEAR.season)
      .eq("episode_number", DISCUSSION_TO_CLEAR.ep),
    "Clearing discussion questions",
  );
  must(await db.from("club_recommendations").delete().eq("club_id", p.club.id), "Clearing watch-next result");
  step("Cleared cached discussion questions and watch-next result");

  // Remixes count against the 3-a-day limit, so clearing them gives the demo all 3 back.
  must(
    await db.from("show_mixtapes").delete().eq("club_id", p.club.id).in("tmdb_id", p.showIds),
    "Clearing old mixtapes",
  );
  must(
    await db.from("show_mixtapes").insert({
      club_id: p.club.id,
      tmdb_id: SEVERANCE.tmdbId,
      title: SEVERANCE_MIXTAPE.title,
      tagline: SEVERANCE_MIXTAPE.tagline,
      tracks: SEVERANCE_MIXTAPE.tracks,
      input_hash: SEVERANCE_MIXTAPE.inputHash,
      model: SEVERANCE_MIXTAPE.model,
      remix: false,
      created_by: p.lilly.id,
      created_at: isoHoursAgo(MIXTAPE_HOURS_AGO, now),
    }),
    "Adding the Severance mixtape",
  );
  step(`Cleared ${p.mixtapes.length} old tape(s), added the Severance mixtape "${SEVERANCE_MIXTAPE.title}"`);
}

// ─── Main ───────────────────────────────────────────────────────────────────

try {
  const plan = await buildPlan();
  printPlan(plan);

  if (DRY_RUN) {
    console.log("Dry run: nothing was changed.");
    process.exit(0);
  }
  if (!AUTO_YES) {
    if (!process.stdin.isTTY) fail("No terminal to confirm in. Re-run with --yes to apply, or --dry-run to preview.");
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = (await rl.question('Type "yes" to apply these changes: ')).trim().toLowerCase();
    rl.close();
    if (answer !== "yes") {
      console.log("Cancelled. Nothing was changed.");
      process.exit(0);
    }
  }

  console.log("\nApplying…");
  await apply(plan);

  console.log(`
Done. One thing the script can't do from here:
  Lilly's "Starting fresh or already watching?" prompt on The Sopranos is also hidden by a flag saved in
  the browser once it's been answered. In the browser you'll demo from, open the app, then the DevTools
  console, and run:
    localStorage.removeItem("ec:fresh-prompt:${SOPRANOS.tmdbId}")
  (Or sign in as Lilly in a private window, which starts with no flags saved.)
`);
} catch (err) {
  console.error(`\n✖ ${err.message}`);
  console.error("Stopped partway. Every step is safe to repeat, so fix the problem and run it again.");
  process.exit(1);
}
