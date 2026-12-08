# EasyTOEIC

A Vietnamese-language TOEIC study application combining personal vocabulary, spaced repetition, practice tests, and multiplayer learning games.

![Next.js](https://img.shields.io/badge/Next.js-15.5.29-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6?logo=typescript)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Auth-3FCF8E?logo=supabase)

<!-- TODO: Add the canonical live demo URL after recording it in repository metadata. -->
<!-- TODO: Add a repository-hosted screenshot or demo GIF of the current application. -->

## Overview

EasyTOEIC connects vocabulary saved during TOEIC practice with a personal review queue. Learners organize words into collections and topics, review them with server-scheduled SRS, and practice through tests and games. The interface and learning explanations primarily target Vietnamese speakers.

- **Personal vocabulary:** collection/topic management, detailed word entries, Excel/CSV import, Excel/CSV export, and JSON backup export.
- **Spaced repetition:** flashcards, quizzes, typing and pronunciation practice; ratings go through an idempotent PostgreSQL RPC rather than client-calculated scheduling.
- **TOEIC practice and exams:** Parts 1–7, audio and images, saved attempts, submission, results, review, notes, annotations, and vocabulary saving.
- **Eight learning games:** Grammar, Dictation, Word Blast, Quiz, Word Rain, Matching, Collocation, and Sentence Building; solo play, quick matching, friend rooms, history, and weekly rankings.
- **Contextual word lookup:** authenticated server-side lookup with Gemini → Groq → OpenRouter provider fallback for AI-enabled users; personal vocabulary and an English dictionary path otherwise.
- **Onboarding:** a four-step tour, checklist, 15-word starter pack, and a copyable prompt for preparing vocabulary spreadsheets with an external AI tool.

Game content combines published ETS sources with eligible vocabulary contributions. Sharing is controlled through collection contribution settings; private collections are not simply exposed to all players.

## Architecture

The browser calls Supabase directly for user-scoped data and database RPCs. Next.js route handlers handle privileged media signing and external AI calls. PostgreSQL migrations define ownership rules, attempt lifecycles, scoring, and content preparation queues.

```mermaid
flowchart TD
    Learner[Browser] --> UI[Next.js App Router UI]
    UI --> Auth[Supabase Auth]
    UI --> Services[services/ and feature services]
    Services --> DB[(Supabase PostgreSQL: RLS and RPCs)]
    UI --> API[app/api: authenticated route handlers]
    API --> Auth
    API --> DB
    API --> Media[Supabase Storage or private Cloudflare R2]
    API --> Providers[Gemini / Groq / OpenRouter]
    DB --> Jobs[Game content and session jobs]
    Jobs --> DB
    UI --> Local[Browser session and onboarding storage]
```

Important boundaries:

- [`middleware.ts`](middleware.ts) delegates session refresh and `/app` protection to [`lib/supabase/middleware.ts`](lib/supabase/middleware.ts).
- [`app/app/page.tsx`](app/app/page.tsx) serves an auth-neutral shell. [`AppPageContent.tsx`](app/app/AppPageContent.tsx) owns authenticated application state and tab navigation.
- [`services/progressService.ts`](services/progressService.ts) submits ratings to `submit_vocabulary_rating`. The database owns review intervals and logs; see the [SRS implementation contract](docs/SRS_TARGET_SPEC.md).
- [`features/toeic-tests`](features/toeic-tests) contains test import validation, attempt services, media authorization, and the learning workspace.
- [`features/games`](features/games) contains game configuration, round UI, matchmaking/room services, and content preparation. SQL in [`supabase/migrations`](supabase/migrations) defines the server contracts.

```text
app/          Pages, layouts, authentication callback, and API routes
components/   Shared UI, dashboard, flashcards, vocabulary, and account screens
features/     Games, TOEIC tests, onboarding, synonyms, and review reminders
services/     Vocabulary, progress, profile, dashboard, and import/export services
lib/          Supabase clients, auth, SRS helpers, media/runtime utilities
contexts/     Shared React context, including toast notifications
hooks/        Reusable browser/UI hooks
supabase/     Local configuration, migrations, seed placeholder, SQL verification
scripts/      TOEIC import, media upload/audit, game preparation, AI access tools
docs/         Implementation contracts, design plans, audits, and reports
public/       Public assets, including logo.svg
```

## Tech stack

Versions below distinguish declared dependency ranges from the checked-in lockfile. Install with `npm ci` to use that lockfile.

| Component | `package.json` | `package-lock.json` |
|---|---|---|
| Next.js / App Router | `^15.5.29` | `15.5.29` |
| React / React DOM | `^19.2.1` | `19.2.8` |
| TypeScript, strict mode | `5.9.3` | `5.9.3` |
| Tailwind CSS / PostCSS integration | `4.1.11` | `4.1.11` |
| Supabase JavaScript client | `^2.111.0` | `2.111.0` |
| Supabase SSR | `^0.12.4` | `0.12.4` |
| Vitest | `^4.1.10` | `4.1.10` |
| jsdom | `^31.0.1` | `31.0.1` |
| ESLint | `9.39.1` | `9.39.1` |
| SheetJS | CDN tarball for `0.20.3` | `0.20.3` |

Additional dependencies include GSAP, Motion, Lucide icons, QR code generation, and `aws4fetch` for R2 signing. Local Supabase configuration targets **PostgreSQL 17**.

## Getting started

### Prerequisites

- **Node.js 22.22.2 or newer within 22.x, or Node.js 24.15.0 or newer within 24.x.** These satisfy the locked jsdom, Vitest, Supabase, and ESLint engine constraints. The repository does not pin a Node version through `engines`, `.nvmrc`, or `.node-version`; the Next.js minimum alone is insufficient for the complete toolchain.
- **npm** with lockfile-v3 support. No npm version is pinned.
- A Supabase project with this repository's migrations applied. For a local database, install the Supabase CLI and a Docker-compatible container runtime.
- Optional provider/storage accounts for AI lookup, media signing, and dictation preparation.

### Install

```bash
git clone https://github.com/ngoquangphuc29306/Study-Toeic.git
cd Study-Toeic
npm ci
cp .env.example .env.local
```

PowerShell alternative for the last command:

```powershell
Copy-Item .env.example .env.local
```

Fill in the public Supabase URL and anon key before starting the application or building it. `.env.local` is ignored by Git. Keep service-role credentials, provider keys, and R2 secrets server-side.

### Database and authentication

For an existing development project, use its URL/keys and apply the migrations through your established Supabase deployment process. For a disposable local instance:

```bash
npx supabase start
npx supabase status
npx supabase db reset
npx supabase db lint
```

`db reset` rebuilds the **local** database and applies migrations; it destroys existing local data. Do not use a remote reset against a production project. Use the local URL and keys reported by the CLI in `.env.local`.

The configured local ports are API `54321`, PostgreSQL `54322`, and Studio `54323`. [`supabase/seed.sql`](supabase/seed.sql) intentionally contains no learner or TOEIC dataset. Register a user through the application; add personal vocabulary through onboarding/import or supply TOEIC content separately.

Check Supabase Auth's Site URL and redirect allowlist against your actual origin, `/auth/callback`, and password-reset flow. The local config currently uses `http://127.0.0.1:3000` for `site_url`; the environment template uses `http://localhost:3000`. Align them deliberately instead of treating the two origins as interchangeable.

### Run locally

```bash
npm run dev
```

Open **http://localhost:3000** and sign up or sign in. To select another port:

```bash
npm run dev -- --port 3002
```

Update your auth origin configuration when changing ports. Pointing local development at a hosted Supabase project writes to that project's real data.

### Checks and production build

| Command | Purpose |
|---|---|
| `npm test` | Run Vitest tests |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Run the repository's ESLint command |
| `npx tsc --noEmit` | Check TypeScript; the project config excludes test files |
| `npm run build` | Build Next.js, including its configured type validation |
| `npm run toeic:import -- --help` | Show the TOEIC importer flags |

Tests include Node service tests and jsdom component tests. SQL verification scripts are under [`supabase/tests`](supabase/tests); `npm test` does not execute them. There is no checked-in GitHub Actions workflow or maintained browser E2E runner configuration.

`next.config.ts` sets `output: 'standalone'`. For a self-hosted production build, copy static/public assets beside the generated server and run it:

```bash
npm run build
node -e "const fs=require('node:fs');fs.cpSync('public','.next/standalone/public',{recursive:true});fs.cpSync('.next/static','.next/standalone/.next/static',{recursive:true})"
node .next/standalone/server.js
```

The package also defines `npm start` as `next start`; Next.js warns about using that command with standalone output. Run lint separately: the build config explicitly skips ESLint. Apply database contract migrations before deploying a client that depends on them.

## Environment variables

Every variable in [`.env.example`](.env.example) appears below. Examples are illustrative, not working credentials. “Conditional” means required only for the specified feature.

| Variable | Required | Description | Example |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase API URL; validated at import time | `http://127.0.0.1:54321` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anon key; database access still depends on auth/RLS | `<local-anon-key>` |
| `NEXT_PUBLIC_SITE_URL` | Optional | Origin used by the site URL helper, including password-reset links | `http://localhost:3000` |
| `NEXT_PUBLIC_APP_URL` | Optional | Signup email callback origin; defaults to localhost:3000 | `http://localhost:3000` |
| `SUPABASE_URL` | Conditional | Server/admin API URL; media helpers can fall back to the public URL | `http://127.0.0.1:54321` |
| `SUPABASE_SERVICE_ROLE_KEY` | Conditional | Privileged media/avatar signing, content preparation, and admin scripts | `<server-only-service-role-key>` |
| `TOEIC_MEDIA_STORAGE` | Optional | Set `r2` for R2 media; otherwise use the Supabase storage path | `r2` |
| `TOEIC_R2_ACCOUNT_ID` | Conditional | R2 account ID; used with the other R2 settings | `<32-character-account-id>` |
| `TOEIC_R2_BUCKET` | Conditional | R2 bucket name | `toeic-media` |
| `TOEIC_R2_ACCESS_KEY_ID` | Conditional | Server-side R2 access key | `<r2-access-key-id>` |
| `TOEIC_R2_SECRET_ACCESS_KEY` | Conditional | Server-side R2 secret | `<r2-secret-access-key>` |
| `TOEIC_EXTERNAL_MEDIA_HOSTS` | Conditional | Comma-separated exact hostnames allowed for imported legacy HTTPS references | `media.example.org` |
| `GEMINI_API_KEY` | Conditional | Enables Gemini in the AI lookup chain | `<gemini-api-key>` |
| `GEMINI_MODEL` | Optional | Gemini model identifier; template and code default shown | `gemini-3.1-flash-lite` |
| `GROQ_API_KEY` | Conditional | Groq lookup; also required for new dictation alignment work | `<groq-api-key>` |
| `GROQ_MODEL` | Optional | Groq chat model; not the dictation transcription model | `openai/gpt-oss-120b` |
| `OPENROUTER_API_KEY` | Conditional | Enables OpenRouter in the AI lookup chain | `<openrouter-api-key>` |
| `OPENROUTER_MODEL` | Optional | OpenRouter model/router identifier | `openrouter/free` |

Provider names/model IDs describe the configuration implemented here; they do not guarantee provider availability, free quotas, or future pricing.

The code also recognizes optional build-time game rollout flags, not listed in the environment template: `NEXT_PUBLIC_GAME_FLAG_SOLO`, `NEXT_PUBLIC_GAME_FLAG_FRIENDS`, `NEXT_PUBLIC_GAME_FLAG_QUICK`, and `NEXT_PUBLIC_GAME_FLAG_LEADERBOARD`. All default to enabled; `false`, `0`, or `off` disable the corresponding UI feature. See [`gameFlags.ts`](features/games/config/gameFlags.ts).

## Routes and operator tools

### Application routes

| Route | Purpose |
|---|---|
| `/` | Public landing page |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | Authentication screens |
| `/auth/callback` | Authentication callback |
| `/app` | Dashboard and internal study/vocabulary tabs |
| `/app?tab=toeic-tests` | TOEIC catalog tab; `/app/tests` redirects here |
| `/app/account` | Profile and account settings |
| `/app/tests/[testId]` | Test details |
| `/app/tests/attempts/[attemptId]` | Attempt workspace; `/result` and `/review` are child routes |
| `/app/tests/history` | Test history |
| `/app/games` | Game lobby |
| `/app/games/play/[id]`, `/app/games/match/[kind]`, `/app/games/room/[code]` | Play, quick matching, and friend rooms |
| `/app/games/history`, `/app/games/leaderboard`, `/app/games/moderation` | Game history, rankings, and moderation UI |

App tab query parameters restore client tab state; they are not separate page modules. The legacy `/app?tab=games` request redirects to `/app/games`. `/app` and its descendants require a session; privileged operations have additional server/database checks.

### Word lookup API

`POST /api/toeic-tools/lookup` accepts a JSON body with a nonempty `term` of at most 80 characters and optional `context` of at most 500 characters:

```json
{
  "term": "revised",
  "context": "Please review the revised schedule."
}
```

A successful response includes `term`, `phonetic`, `partOfSpeech`, `definitions`, and `examples`; an AI response also includes structured `lesson` data. Text depends on the selected source/provider. Unauthenticated requests return `401`; invalid input returns `400`; lookup throttling can return `429`; unavailable lookup returns `503`.

AI lookup requires both a configured provider key and the database `has_ai_access` grant. Without that grant/key combination, the route checks the user's vocabulary and then the English dictionary service. If the AI chain is selected and every configured provider fails, the route returns an error instead of silently switching to that dictionary path.

Administrators can grant or revoke AI access with the existing script:

```bash
node --env-file=.env.local --experimental-strip-types scripts/grant-ai-access.ts learner@example.com true
node --env-file=.env.local --experimental-strip-types scripts/grant-ai-access.ts learner@example.com false
```

This changes the matched user's `app_metadata.ai_access` in the configured project. Its JSON output includes `userId`, `email`, and `ai_access`. Never run it with a service-role key in browser code.

Other route handlers provide TOEIC media URLs, avatar signing, and game sentence/dictation preparation. Their implementations live under [`app/api`](app/api).

### TOEIC import and media

Supply your own source JSON/media; no ETS dataset is bundled. The importer validates and writes reports by default:

```bash
npm run toeic:import -- --file /path/to/test.json --dry-run
```

It prints a validation summary and writes a JSON report and media manifest under `reports/toeic` by default. Input validation is defined in [`features/toeic-tests/importer`](features/toeic-tests/importer). For a **local** Supabase target only:

```bash
npm run toeic:import -- --file /path/to/test.json --media-dir /path/to/media --apply
```

`--apply` rejects non-loopback database URLs. `--replace-draft` requires `--apply` and uses the importer RPC's draft replacement rules. `--report /path/to/report.json` selects the report destination. Importing content is distinct from publishing it and preparing game content; do not assume a fresh database already has playable ETS tests.

R2 inventory and upload commands:

```bash
npm run toeic:r2 -- /path/to/ets-json /path/to/ets-media
npm run toeic:r2 -- /path/to/ets-json /path/to/ets-media --upload
npm run toeic:audit-media -- --file /path/to/test.json
```

The first R2 command inventories files; `--upload` writes available objects and preserves existing keys. Missing files are reported and produce a nonzero exit code. The media audit checks referenced URLs; always provide `--file`, since its default prototype path is not bundled. For R2 playback, configure all R2 variables, set `TOEIC_MEDIA_STORAGE=r2`, and allow the exact legacy source hosts present in your data. Supabase still stores tests, answers, and attempt history.

### Game operations

Content synchronization and session expiration have SQL jobs registered conditionally when `pg_cron` is available. Check the installed jobs before enabling multiplayer:

```sql
select jobname, schedule, command
from cron.job
where jobname in ('game-content-reconcile', 'game-content-sync', 'game-session-expiry');
```

If `pg_cron` is absent, that query cannot run; configure an appropriate scheduler. In particular, the migrations request `game_content.expire_sessions(100)` every five seconds. Abandoned-session finalization depends on this work running. Inspect the [game content](supabase/migrations/20261207010000_game_content.sql) and [game session](supabase/migrations/20261207020200_game_sessions.sql) migrations for the actual job definitions.

Dictation needs audio aligned to its transcript. Preparing new alignment work uses server credentials, R2, and `GROQ_API_KEY`; it uses Whisper models independently of `GROQ_MODEL`. Users without AI access can use already-aligned content. Sentence Building also has a server-side preparation queue. Preparation scripts are [`prepare-game-dictation.ts`](scripts/prepare-game-dictation.ts) and [`prepare-game-sentences.ts`](scripts/prepare-game-sentences.ts).

## Known limitations

- A fresh database has no published TOEIC dataset; game availability depends on sufficient validated/prepared content for the selected source and round count.
- Onboarding completion is stored per user in browser localStorage, not synchronized across devices. Starter-pack matching is not a cross-device atomic uniqueness guarantee.
- SQL verification, provider/storage integration, and browser journeys need separate execution; a green Vitest run does not establish production readiness or field Core Web Vitals.
- Self-hosted game jobs and media/provider configuration are operational requirements, not supplied by the Next.js frontend alone.

## Contributing

1. Branch from the latest `main` and keep changes focused.
2. Add or update tests for behavior changes; update migrations and SQL verification when database contracts change.
3. Run the relevant Vitest tests, TypeScript, ESLint, and production build. For SQL changes, also validate against a disposable Supabase database.
4. Open a pull request describing the problem, resulting behavior, and validation. Include interface screenshots when useful, without credentials or private learner data.

Implementation references and historical reports are in [`docs`](docs). Check current source before treating a design plan or old audit as a description of shipped behavior.

## License

No project-level `LICENSE` file or package `license` field is present. License files inside bundled skill directories apply to those files and do not establish a license for the application. TOEIC source material and third-party assets must be considered separately.

<!-- TODO: Repository owner must choose and add a project-level LICENSE before a license badge can be included. -->
