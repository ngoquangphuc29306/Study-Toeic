# Google Authentication Implementation Plan

> Execute in this session using the existing checkout. User requested proceeding with the selected proposal.

**Goal:** Add Google signup and login without asking for a name or password.

**Architecture:** Reuse Supabase SSR browser PKCE and the existing callback/session middleware. Preserve existing accounts and initialize names only when creating missing profiles.

**Tech Stack:** Next.js 15, React 19, Supabase SSR, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-google-auth-design.md`

## Global Constraints

- No new dependencies or schema changes; retain email/password.
- No client-side Google secret or app-managed account merging.
- Existing profiles and user IDs remain unchanged.

## Review Focus

- Malicious `next` values fall back to `/app`, including backslashes and control characters.
- Google cancellation or expired callback gives a readable error and retry destination.
- Slow OAuth initiation prevents duplicate clicks and competing email submission.
- Google metadata creates a usable name within the existing profile limit.
- Protected routes and switching auth screens preserve the requested path and query.

### Task 1: Destination and callback safety

Files: `lib/auth/safe-redirect.ts`, `app/auth/callback/route.ts`, `lib/supabase/middleware.ts`, tests alongside helpers and callback.

- [x] Add and run regression tests for callback success, provider denial, failed exchange, missing code, and malicious destinations.
- [x] Reuse safe redirect validation, preserve `next` on errors, and retain protected-route query strings.

### Task 2: Google sign-in and profile name

Files: shared `components/auth/google-sign-in-button.tsx`, login form, signup page, `lib/profile/initialDisplayName.ts`, `services/profileService.ts`, corresponding tests.

- [x] Test Google request options, pending/retry behavior and metadata fallback.
- [x] Add the shared button above both existing forms with synchronized pending state and Vietnamese callback error feedback.
- [x] Preserve destination links and initialize Google names without overwriting existing profiles.

### Task 3: Setup and verification

Files: `docs/google-auth-setup.md`, `README.md`.

- [x] Document exact Google Cloud/Supabase configuration and hosted account-linking checks.
- [x] Run focused tests, TypeScript, lint on changed files, and production build.
- [x] Review final diff and report any unverified external configuration.

## Verification results

- 37 tests passed across 7 focused auth/profile/navigation suites.
- ESLint passed for all changed TypeScript files (existing `.eslintignore` migration warning only).
- Production build passed, including TypeScript validation.
- Browser smoke checks passed against the production build: both Google buttons visible, mobile signup has no horizontal overflow, auth-screen links retain the destination, cancellation displays a Vietnamese retry message, and protected-route redirects retain query parameters.
- Restored missing installed dependencies using the existing manifest; package.json and package-lock.json unchanged.
- Public Supabase Auth settings reported `googleEnabled: false`. Google Cloud/provider setup and real Google account-linking remain to be verified by the owner; setup instructions are in `docs/google-auth-setup.md` and were also provided directly in chat.
- After setup and restarting the local server on port 3000, the owner confirmed the feature was working and requested pushing and merging to main. Same-email identity reuse should still be included in production rollout checks.
- Pre-merge full suite passed with dummy public Supabase environment values: `npm test -- --maxWorkers 4`, 211 files passed / 1 skipped; 1,109 tests passed / 1 skipped. Plain `npm test` lacks these environment variables for five existing UI suites, so the test process was supplied `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co` and `NEXT_PUBLIC_SUPABASE_ANON_KEY=test-anon-key`; no real project credentials were used.
