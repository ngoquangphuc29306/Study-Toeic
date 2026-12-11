# EasyTOEIC

Turn the words you miss in TOEIC practice into a personal vocabulary deck with spaced-repetition review.

![Next.js 15](https://img.shields.io/badge/Next.js-15-171717?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_17-3ecf8e?logo=supabase&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)
![Vitest 4](https://img.shields.io/badge/Vitest-4-6e9f18?logo=vitest&logoColor=white)

[Overview](#overview) · [Architecture](#architecture) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [Usage](#usage) · [Project structure](#project-structure) · [Testing](#testing) · [Contributing](#contributing) · [License](#license)

URL: https://easy-toeic.vercel.app/

Google sign-in setup: [Google Cloud and Supabase configuration](docs/google-auth-setup.md).

## Overview

TOEIC learners meet hundreds of unfamiliar words in practice tests and usually lose them once the test ends. EasyTOEIC keeps the test, the words, and the review schedule in one app. The interface is in Vietnamese.

### Key features

- **Vocabulary collections.** Organize words by collection and topic. Import a spreadsheet, start from a 15-word office starter pack, export to Excel or CSV, or download a JSON backup.
- **Spaced-repetition review.** Rate each flashcard Again, Hard, Good, or Easy. A database function records the rating and schedules the next review. Spelling, pronunciation, and synonym drills use the same deck.
- **TOEIC Parts 1–7.** Practice single parts or sit a timed exam with listening audio, autosave, question flags, annotations, and notes. After submitting, review mistakes, retry missed questions, and save new words to a collection.
- **Word lookup.** Look up any word in a test. Learners with AI access get a Gemini, Groq, or OpenRouter answer. Everyone else gets their own saved definition first, then an English dictionary entry.
- **Eight study games.** Grammar, dictation, Word Blast, quiz, Word Rain, matching, collocations, and sentence building. Play solo, in a quick match, or in a friend room, with history and weekly rankings.
- **Progress tracking.** The dashboard shows study activity and streaks. A separately gated progress workspace adds goals, achievements, community rankings, and profile privacy settings.

## Architecture

The browser talks to Supabase directly for authentication and study data. Row-level security scopes every query to the signed-in learner. Next.js route handlers cover only the work that needs server credentials or a third-party API.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg">
  <img alt="EasyTOEIC request paths: the browser reads and writes study data in Supabase under row-level security; the Next.js server checks sessions, signs media URLs, and calls lookup and AI providers." src="docs/assets/architecture-light.svg" width="100%">
</picture>

<details>
<summary>Mermaid source</summary>

```mermaid
flowchart LR
    accTitle: EasyTOEIC request paths
    accDescr: The browser signs in and reads or writes study data in Supabase under row-level security. The Next.js server checks sessions, signs media URLs, and calls lookup and AI providers.
    Browser(["Learner browser"])
    Next["Next.js 15 server"]
    Supa[("Supabase<br/>Auth · PostgreSQL 17")]
    Lookup["Lookup & AI APIs"]
    Media[("Media storage<br/>Supabase Storage · R2")]

    Browser -->|sign-in · study data · RLS| Supa
    Browser -->|pages · /api| Next
    Next -->|session checks| Supa
    Next -->|word lookup| Lookup
    Next -->|sign URL| Media
    Browser -->|playback · signed URL| Media

    classDef default fill:#ffffff,stroke:#2d3142,color:#2d3142
    classDef focal fill:#fdf2f8,stroke:#db2777,color:#2d3142,stroke-width:2px
    classDef ext fill:#f5f5f5,stroke:#9ca3af,color:#2d3142,stroke-dasharray:4 3
    class Supa focal
    class Lookup ext
```

</details>

The diagram follows the [diagram-design](https://github.com/cathrynlavery/diagram-design) style rules. To change it, edit and run [`docs/assets/build-architecture-diagram.mjs`](docs/assets/build-architecture-diagram.mjs), which rewrites both SVGs.

| Path | How it works | Source |
| --- | --- | --- |
| Review | `submit_vocabulary_rating` schedules the next review and records each rating once, even on retry. | [progressService.ts](services/progressService.ts) |
| Test scoring | Attempts are submitted to PostgreSQL, which scores them. | [toeicSubmissionService.ts](features/toeic-tests/services/toeicSubmissionService.ts) |
| Media | The server checks that requested media belongs to the test, then signs a short-lived Supabase Storage or R2 URL. | [toeicMediaService.ts](features/toeic-tests/server/toeicMediaService.ts) |
| Lookup | Rate-limited to 20 requests per 60 seconds. With AI access and at least one key, it tries Gemini, Groq, then OpenRouter. Otherwise it checks personal vocabulary, then `dictionaryapi.dev`. | [lookup/route.ts](app/api/toeic-tools/lookup/route.ts) |
| Games | Database functions run sessions, rounds, and scoring. Where `pg_cron` exists, migrations schedule content sync, pool refreshes, and session expiry. New dictation clips are aligned with Groq Whisper on first play and reused afterward. | [migrations](supabase/migrations) · [prepare-game-dictation.ts](scripts/prepare-game-dictation.ts) |
| Routing | `middleware.ts` refreshes the Supabase session on each request and redirects signed-out visitors away from `/app`. | [middleware.ts](middleware.ts) |

## Tech stack

| Layer | Technology |
| --- | --- |
| Web app | Next.js 15 App Router, React 19, TypeScript 5.9 (strict) |
| UI | Tailwind CSS 4, Lucide icons, Motion, GSAP, canvas-confetti |
| Data and auth | Supabase Auth, `@supabase/ssr`, PostgreSQL 17 (local config), 82 SQL migrations |
| Files and media | SheetJS (`xlsx`) for spreadsheets, Supabase Storage, optional Cloudflare R2 via `aws4fetch` |
| Tooling | npm, Vitest 4, jsdom, ESLint 9 |
| Hosting | Vercel (`vercel.json` pins region `sin1`), or the Next.js standalone server |

Exact versions are in [package-lock.json](package-lock.json).

## Getting started

### Prerequisites

- **Node.js** 22.22.2+ on the 22.x line, or 24.15.0+ on the 24.x line. jsdom 31, used by the tests, sets this floor.
- **npm**
- **Docker** (or another Docker-compatible runtime) to run Supabase locally

### 1. Install

```sh
git clone https://github.com/ngoquangphuc29306/Study-Toeic.git
cd Study-Toeic
npm install --no-save
```

The lockfile is missing two peer packages of `@napi-rs/wasm-runtime` (`@emnapi/core` and `@emnapi/runtime`), so `npm ci` can stop. `npm install --no-save` resolves them without rewriting `package.json` or the lockfile.

### 2. Start Supabase

```sh
npx supabase start
npx supabase status
```

On first start the CLI applies every migration and prints the local URL and keys. Local ports from [supabase/config.toml](supabase/config.toml):

| Service | Port |
| --- | --- |
| API | `54321` |
| PostgreSQL | `54322` |
| Studio | `54323` |

The [seed file](supabase/seed.sql) creates no learners and no published tests. To use a hosted project instead, apply the migrations there and use its URL and keys.

### 3. Configure the environment

```sh
cp .env.example .env.local
```

On PowerShell, use `Copy-Item .env.example .env.local`.

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from `npx supabase status`. For local auth, set `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_SITE_URL` to `http://127.0.0.1:3000`, because the local Supabase `site_url` uses `127.0.0.1` while the template uses `localhost`. For any other origin, add `/auth/callback` and `/reset-password` to the Supabase Auth redirect URLs.

### 4. Run

```sh
npm run dev
```

Open <http://127.0.0.1:3000>, register at `/signup`, then go to `/app`. On a fresh database, add the starter pack or create a collection to try a flashcard session.

### Environment variables

Only the first row is required. All other variables are server-only unless prefixed `NEXT_PUBLIC_`. See [.env.example](.env.example).

| Variable | Needed for | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Always | Supabase API URL and anon key. The app throws at startup without them. |
| `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL` | Auth emails | Origin for the sign-up callback and the password-reset link |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Privileged server work | Signing Supabase media, preparing dictation clips, local test import |
| `TOEIC_MEDIA_STORAGE` | R2 media | `r2` to serve test media from R2. Leave empty for Supabase Storage. |
| `TOEIC_R2_ACCOUNT_ID`, `TOEIC_R2_BUCKET` | R2 media | Account ID (32 lowercase hex characters) and bucket name |
| `TOEIC_R2_ACCESS_KEY_ID`, `TOEIC_R2_SECRET_ACCESS_KEY` | R2 media | Credentials for signing playback URLs and for uploads |
| `TOEIC_EXTERNAL_MEDIA_HOSTS` | Legacy media | Comma-separated exact hostnames allowed for external HTTPS media |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | AI lookup | Gemini key and model. Default model: `gemini-3.1-flash-lite`. |
| `GROQ_API_KEY`, `GROQ_MODEL` | AI lookup, dictation alignment | Groq key and chat model. Default model: `openai/gpt-oss-120b`. Dictation alignment uses the same key with Whisper. |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | AI lookup | OpenRouter key and model. Default model: `openrouter/free`. |
| `GAMIFICATION_PREVIEW_USER_IDS` | Progress preview | Comma-separated Supabase Auth user UUIDs with preview access |
| `GAMIFICATION_ENABLED` | Progress rollout | Default `false`. When `true`, the server also checks account activation. |
| `GAMIFICATION_SUPPORT_EMAIL` | Progress privacy page | Monitored support address shown to learners |
| `NEXT_PUBLIC_GAME_FLAG_SOLO`, `_QUICK`, `_FRIENDS`, `_LEADERBOARD` | Game lobby | All default to on. Set `false`, `0`, or `off` at build time to hide that lobby feature. See [gameFlags.ts](features/games/config/gameFlags.ts). |

## Usage

### Routes

| To… | Open |
| --- | --- |
| Review vocabulary, manage collections, see the dashboard | `/app` |
| Pick a published test, or revisit past attempts | `/app/tests`, `/app/tests/history` |
| Play solo, find an opponent, or join a friend room | `/app/games` |
| See game history or weekly rankings | `/app/games/history`, `/app/games/leaderboard` |
| See goals, community, or privacy settings (progress access required) | `/app/progress`, `/app/progress/community`, `/app/progress/privacy` |
| Manage your profile | `/app/account` |
| Moderate game content (game moderators) or administer progress (learning admins) | `/app/games/moderation`, `/app/progress/admin` |

### Import a TOEIC test

The importer validates a source JSON file and writes a report and media manifest to `reports/toeic/`. With `--apply`, it writes the test as a **draft**, and only when `SUPABASE_URL` points to `localhost`, `127.0.0.1`, or `::1`. Learners see only published tests.

```sh
npm run toeic:import -- --help
npm run toeic:import -- --file /path/to/test.json --dry-run
npm run toeic:import -- --file /path/to/test.json --media-dir /path/to/media --apply
```

### Audit external media URLs

The `toeic:audit-media` npm script passes `--experimental-default-type`, which Node 24 rejects. Run the script directly instead:

```sh
node --env-file=.env.local --experimental-strip-types scripts/audit-toeic-media-urls.ts --file /path/to/test.json
```

### Upload media to R2

This command lists what would be uploaded. Add `--upload` to write the objects. Existing keys are never overwritten.

```sh
npm run toeic:r2 -- /path/to/ets-json /path/to/ets-media
```

### Grant AI lookup access

This sets `app_metadata.ai_access` on a user, looked up by email or UUID. It needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. Pass `false` to revoke.

```sh
node --env-file=.env.local --experimental-strip-types scripts/grant-ai-access.ts learner@example.com true
```

### Production build

Next.js builds a standalone server (`output: 'standalone'` in [next.config.ts](next.config.ts)). To self-host, copy the static assets next to the server, then start it:

```sh
npm run build
node -e "const fs=require('node:fs'); fs.cpSync('public','.next/standalone/public',{recursive:true}); fs.cpSync('.next/static','.next/standalone/.next/static',{recursive:true})"
node .next/standalone/server.js
```

`next build` skips ESLint (`ignoreDuringBuilds: true`). Run `npm run lint` separately.

## Project structure

```text
app/
  app/                 Signed-in pages: dashboard, tests, games, progress, account
  api/                 Route handlers: lookup, media signing, avatars, progress, game prep
  auth/callback/       Supabase auth callback
  login/ signup/ …     Public auth pages
components/            Shared UI, flashcards, vocabulary manager, account settings
contexts/              React context providers
features/
  games/               Eight game modes, lobby, matchmaking, rooms, moderation
  gamification/        Goals, achievements, community, rollout gates
  onboarding/          First-run tour, checklist, starter pack
  review-reminder/     Review reminders
  synonym-practice/    Synonym drills
  toeic-tests/         Test importer, attempts, timer, annotator, review tools
hooks/                 Flashcard session and browser hooks
lib/                   Supabase clients, auth, SRS, streaks, spreadsheet helpers
services/              Data access: collections, vocabulary, profiles, progress
scripts/               Test import, media audit and upload, game prep, admin tools
supabase/
  migrations/          Schema, RLS policies, database functions, cron jobs
  tests/               SQL verification scripts
docs/                  Specs, design decisions, audit reports, diagram assets
middleware.ts          Session refresh and route protection
```

## Testing

Five component suites import the Supabase client, which throws without `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Run the suite with `.env.local` loaded:

```sh
node --env-file=.env.local node_modules/vitest/vitest.mjs run
```

Tests that depend on server settings such as `TOEIC_MEDIA_STORAGE` stub them, so an `.env.local` configured for R2 does not change the results. Vitest skips `.claude/`, where agent worktrees keep stale copies of the source.

| Command | Checks |
| --- | --- |
| `npm test` | Vitest: service tests and jsdom component tests. Export the two public Supabase variables first. |
| `npm run test:watch` | Vitest in watch mode |
| `npx tsc --noEmit` | Types. `tsconfig.json` excludes test files. |
| `npm run lint` | ESLint |

The [SQL verification scripts](supabase/tests) run outside Vitest. Run them against a disposable database that has the migrations applied. [`scripts/test-gamification-postgres.mjs`](scripts/test-gamification-postgres.mjs) starts its own temporary PostgreSQL. It needs `embedded-postgres` installed outside this repo, with `GAMIFICATION_TEST_MODULES` set to that installation's `package.json`.

## Contributing

1. Branch from `main`.
2. Add a regression test for any behavior change. If you change a database contract, update the matching script in `supabase/tests/`.
3. In the pull request, describe the learner-facing change and list the checks you ran.

[SRS_TARGET_SPEC.md](docs/SRS_TARGET_SPEC.md) and [TOEIC_TEST_ARCHITECTURE.md](docs/TOEIC_TEST_ARCHITECTURE.md) describe the two main study flows.

## License
