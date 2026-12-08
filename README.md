# Episode Club

A TV-watching club for friends, like a book club for shows. Live at **https://episodeclub.vercel.app**.

Members join a club, track episodes, rate and review shows, discuss them, and get picks for what the club
should watch next: from **Claude Haiku** ("What should we watch next?") and from **ClubRec**, a recommender
trained on Netflix Prize TV ratings ("From the vault: Classic TV picks").

## Features
- Accounts and profiles (Supabase Auth); clubs with invite links and row-level security on all club data
- Show search and posters via TMDB; episode progress tracking; ratings and reviews
- **What should we watch next?**: Claude Haiku 5.5 with structured outputs, using the club's ratings
  (per-club 60 s cooldown, saved picks)
- **From the vault: Classic TV picks** (ClubRec): see below
- Discussion questions and Spotify mixtapes for shows

## Classic TV picks (ClubRec)

Built for my Duke ECE 386 final project. The model, data, training, and evaluation live in
**[lillytpress/episode-club-ml](https://github.com/lillytpress/episode-club-ml)**.

Each member is folded into the trained model from their ratings of catalog shows (ridge regression for the
rating head, centroid for the engagement head). Shows nobody in the club has seen are then ranked by the
members' average score (average beat least misery in the project's club simulation), and every pick shows
each member's predicted stars. Scoring runs inside the API route, with no paid
API calls.

| File | Purpose |
|---|---|
| `src/lib/clubrec/clubrec.ts` | fold-in + group scoring (TypeScript port of the Python code) |
| `src/lib/clubrec/clubrec_shows.json` | exported show parameters (from `src/foldin.py` in episode-club-ml) |
| `src/lib/clubrec/limits.ts` | 10-min TTL cache keyed by club + hash of ratings and added shows; per-user token-bucket rate limit |
| `src/app/api/clubs/[clubId]/classic-picks/route.ts` | authenticated API route (401 signed out, 429 + `Retry-After` when rate-limited) |
| `src/components/ClassicPicks.tsx` | UI on each club page |

## Running locally

```bash
npm install
cp .env.example .env.local   # fill in the keys below
npm run dev                  # http://localhost:3000
```

Environment: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
`TMDB_READ_TOKEN`, `ANTHROPIC_API_KEY`, and optionally `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` for
mixtapes. Database schema: `supabase/migrations/`.

## Tests

```bash
npm run test:unit    # unit tests, including src/lib/clubrec/*.test.ts
npm run typecheck
npm run lint
npm run test:db      # row-level-security policy tests
```

## Stack
Next.js 16 (App Router), React 19, Tailwind CSS 4, Supabase (Postgres + Auth + RLS), Anthropic TypeScript SDK,
Zod, TMDB API. Deployed on Vercel.
