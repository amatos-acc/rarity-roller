# Plan: Rarity Roller on Cloudflare (full version)

Status: **plan only, nothing built yet.** Written 2026-12-31.

The goal is to run the whole game online, for free and with no credit card, on Cloudflare's free
Workers plan, keeping every feature it has today: rolling, Check, Collection, History, Details,
effects, accounts and PvP.

This plan assumes the range change to ±2,000,000.00 (400,000,001 rolls) is finished first, because
it makes every count about 2.5 times faster and the data files smaller.

## 1. What runs where

| Today (Java on your Mac) | On Cloudflare |
|---|---|
| Spring Boot server | One **Worker** written in TypeScript: answers `/api/...`, `/login`, `/signup` |
| `static/` page, effects, art, sound | The same files, served by the Worker as **static assets** (almost unchanged) |
| PostgreSQL | **D1**, Cloudflare's SQLite database |
| PvP rooms in memory + WebSocket | One **Durable Object** per PvP room, using WebSockets |
| `odds.csv` | Bundled into the Worker (16 KB) |
| `leaderboard.csv.gz` (6 MB) | Split into small static asset files; the Worker fetches only the piece it needs |
| `NumberSets` tables (prime sieve etc., ~140 MB) | Not needed: each test is done on the one number being checked (trial division up to √200,000,000 ≈ 14,142 takes microseconds) |
| OddsCalculator, LeaderboardCalculator | Still run on your Mac (see decision D2) |

All of it lives in a new folder, `cloudflare/`, in this same repository. The Java version keeps
working until the Cloudflare version is finished and tested.

## 2. What the Worker has to do (from today's Java)

- **Endpoints:** `POST /api/roll`, `GET /api/check`, `GET /api/explain`, `GET /api/tiers`,
  `GET /api/categories`, `GET /api/me`, `GET /api/progress`, `POST /api/progress/reset-history`,
  `POST /api/progress/reset-collection`, `GET/POST /signup`, `GET/POST /login`, `POST /logout`,
  WebSocket `/pvp`.
- **Tables:** `player`, `saved_roll`, `collected_category`, `app_setting`, plus new `session`
  (replaces Spring's `persistent_logins`) and `login_failure` (for the login slow-down).
- **Security rules to keep:** hashed passwords, the common-password list and the "not your
  username" rule, 1 roll per second, login slow-down (2 free tries, then 1, 2, 4 … 30 s waits),
  trusted browsers (signed cookie), CSRF protection, secure cookies.

## 3. Free-plan limits that shape the design

| Limit (Workers Free) | Effect on the plan |
|---|---|
| **10 ms CPU per request** | Checking 850 categories for one roll is far under this. Two things to measure early: password hashing and near misses (about 80 changed numbers × 850 categories). If either is too slow, near misses move into the browser, and hashing uses PBKDF2 with fewer rounds. |
| 100,000 Worker requests a day | One request per roll; plenty for a small group of players. |
| D1: 5 million rows read, 100,000 rows written a day | Each roll writes 1 `saved_roll` row and only the **newly found** categories (not all ~20 it matches). Re-scoring after a category change happens per player, a little at a time. |
| Worker code size 3 MB (compressed) | Categories and odds fit. The leaderboard goes into static assets instead of the code. |
| Durable Objects: SQLite-backed only, daily limits | PvP rooms hold little data; the WebSocket "hibernation" API keeps them inside the free time. |

Going over a free limit never charges anything: requests fail until the daily reset.

## 4. Stages

Each stage ends with a report of what was built and how it works, like the earlier stages.

### Stage 0: Setup
- You make a Cloudflare account (email only). I can't make accounts for you.
- Install Node.js and Wrangler (Cloudflare's command-line tool).
- Create `cloudflare/` with a "hello" Worker. Run it locally with `wrangler dev` (no account needed),
  then publish it once to a free `*.workers.dev` address to prove the account works.

### Stage 1: The rarity engine in TypeScript
- Port `RollFacts`, `Category`, `CategoryList`, `Points`, `Tier`, `Odds`, and the 850 categories,
  theme by theme (11 themes).
- **Equivalence test:** a small Java tool writes a file of a few million rolls (random ones, plus
  0, ±2,000,000.00, every category's example and every tier's edge) with the categories each
  matches and its points. A TypeScript test (Vitest) must give exactly the same answers for all
  of them.
- Time how long one roll takes, against the 10 ms limit.

### Stage 2: Explanations, near misses and the leaderboard
- Port `Why` and `Explainer` (the "Why?" text), `NearMisses`, and `RarityEngine`.
- Split the leaderboard into asset files (each a few hundred KB), with a small index to find the
  right one. Port `Leaderboard` to read them.
- The equivalence test grows to compare explanation text and near misses too.
- Endpoints without accounts: `/api/check`, `/api/explain`, `/api/tiers`, `/api/categories`.

### Stage 3: The page on the Worker
- Serve `index.html`, the effects, art and sounds from the Worker.
- A temporary roll endpoint without accounts, so the whole page works locally in `wrangler dev`.
- Measure CPU time for every endpoint.

### Stage 4: Accounts
- D1 tables and migrations (Wrangler has its own migration files, like Flyway).
- Sign up, log in and log out pages (same look as `login.html` and `signup.html`).
- Passwords hashed with PBKDF2 (built into Workers; BCrypt is too slow for the 10 ms limit).
- Sessions: a random token in a secure, HttpOnly cookie, stored hashed in D1. "Remember me" makes
  it last 30 days.
- CSRF token (as `/api/me` gives today), the roll limiter, login slow-down and trusted browsers
  (the signing secret is stored with `wrangler secret`, never in the code).

### Stage 5: Progress
- Saving rolls, History (last 100), records, Hall of Fame, Collection, rare numbers, the two
  resets.
- Re-scoring after categories change: each saved roll remembers the points version it was scored
  with, and a player's old rolls are re-scored in small batches when they next visit.

### Stage 6: PvP
- One Durable Object per room: create, invite link, join, take turns, results, as `Room` and
  `RoomService` do today.
- `pvp.js` keeps working with only its connection address changed.

### Stage 7: Counting tools
- Whatever decision D2 picks: keep the Java calculators and check both versions agree, or port the
  calculators to Node.js.
- One command that recounts the odds and leaderboard and writes the files the Worker uses.

### Stage 8: Going live
- Create the real D1 database and secrets, publish, and test everything on the `workers.dev`
  address with throwaway accounts.
- Update the README with the Cloudflare instructions.
- Decide whether the Java server stays in the repository (decision D3).

## 5. Decisions to make before starting

- **D1. Language and helpers.** TypeScript (recommended: it catches mistakes like Java does) or
  plain JavaScript. A tiny router library such as Hono, or no library at all.
- **D2. Where the categories live afterwards.** The odds and leaderboard counts need the
  categories too. Either:
  - keep both a Java and a TypeScript copy of every category, with the equivalence test making
    sure they never differ (more typing for each new category), or
  - make TypeScript the only copy and port the two calculators to Node.js (on the ±2,000,000
    range, Node with all CPU cores should take a few minutes per count).
- **D3. The Java version.** Keep it in the repository as the "run it on your own computer"
  version, or remove it once Cloudflare works.
- **D4. Global leaderboard.** It was removed because the game was staying offline. Once it is
  online it could come back (it is in the git history), now or later.
- **D5. Address.** The free `rarity-roller.<your-name>.workers.dev`, or a domain of your own
  (about $10 a year, needs payment).

## 6. Risks

- **The 10 ms CPU limit** is the biggest unknown. Stage 1 and Stage 3 measure it before anything
  depends on it.
- **Two copies of 850 categories** can drift apart; the equivalence test is what prevents that.
- **Security code is rewritten**, so Stage 4 gets its own careful review and tests.
- **Free-plan limits could change.** The design keeps usage well under them, and going over only
  pauses the game until the next day.
- **Existing accounts don't move over.** The Mac version's passwords use BCrypt and the database
  is local; players make new accounts on the Cloudflare version.
