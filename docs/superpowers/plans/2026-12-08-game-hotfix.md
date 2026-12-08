# Game data, navigation and avatar hotfix

> Execute inline with executing-plans and test-driven-development. Original delivery prohibited commits/pushes; the follow-up authorizes a local commit only. Never push.

**Goal:** Playable ETS sentence games, shared pink/white navigation with existing URLs, faster return to lobby and smaller cached avatars.
**Spec:** `docs/superpowers/reports/2026-12-08-game-data-navigation-avatar-audit.md` (approved in chat).
**Architecture:** Persist prepared sentence chunks/orders with existing source/version checks; real lobby at existing `/app/games`, shared game layout and old query URL compatibility; batch avatar URL cache plus immutable derived thumbnails in private storage.

## Tasks and verification ledger

- [x] Sentence preparation: 698 unique prepared sentences; all 30 published ETS tests have 24–29 items. Validator, SQL lease/version/hidden/source withdrawal checks pass; real builder created 150 temporary sessions / 2,520 rounds across all lengths then rolled back. Future sources prepare on demand and warm via `after()` after ready game requests. Backfill script re-run exits 0.
- [x] Navigation: real `/app/games`, server legacy redirect, persistent game Navbar; all game back links plus dashboard/account entry use canonical route. Deferred joins settle before navbar exits; SQL handles countdown crossing into a started session. Browser fixtures verified quick/friend/play/results Navbar and leave handlers without inviting real learners.
- [x] Avatar: private 128px WebP thumbnails, memory URL cache partitioned by account, five-minute bounded server thumbnail map, expiry/failed-image retry, versioned new upload paths with legacy support, profile change notification. Measured actual 1,188,583 → 4,830 bytes. Tests cover independent viewer refresh on source revision change.
- [x] Final: focused tests, typecheck/build, fresh branch review, repeat baseline navigation/avatar measurements and update report. No commit/push. CSS source exclusion subsequently verified in normal HMR and included in the last build check below.

## Constraints / rulings

- Keep every game route and pink/white styling. `/app?tab=games` remains supported and resolves to the existing `/app/games` route.
- Preserve learner history, reviewed/hidden content, permissions and keys on the server. Preserve original avatars.
- Prepare sentence material in batches with existing configured AI providers; validate all returned chunks/orders against source. Existing prepared material never requires a provider call to start a game.
- Existing uncommitted skill changes and generated artifacts belong to the user; leave them intact.
- Baseline: history→lobby median 875ms; leaderboard→lobby 972ms; leaderboard avatar after data 737ms, source image 1,188,583 bytes. Repeat desktop warm local with HMR disabled for comparison, then restore normal dev watching after verification.

## Verification / review ledger

- Red→green: sentence payload trust boundary, legacy-route behavior, signed URL dedup/expiry/invalidation/account switch, image error retry, versioned uploads, deferred lobby join exit, started-lobby SQL exit.
- Focused verification: 40 files / 128 tests pass; typecheck passes; targeted ESLint has no code errors. Full repo run: 798 pass, 6 known failures (progress batching/app-data mocks), one Dashboard suite cannot load its mocked environment, one test skipped. Reproduced the same 3 failing files using the original Navbar from HEAD and unchanged core service files; temporary comparison files removed.
- Fresh review found two Important findings (pending join exit; cross-viewer avatar freshness). Fixed both; reviewer re-reviewed and ran 13 focused tests, no remaining Critical/Important findings.
- SQL for migrations `20261208004337` and `20261208010206` applied to configured ToeicProject-dev and these two versions registered with supported `migration repair --status applied`. Earlier migration history was left as found.
- Final optimized build passed, including the CSS source exclusion. Normal HMR positive control also passed: touching app/globals.css caused a real invalidation while generated browser output did not.
- Warm foreground measurements: history→lobby 344ms, leaderboard→lobby 349ms; navigation window 0 REST reads / 1 RSC, versus 14–15 / 2–3 before. Avatar after leaderboard data 570ms; SPA history→leaderboard avatars ready 447ms, no signing calls and no image transfer on repeats. Raw diagnostic and warm-up samples retained in the measurement JSON.
- Ruling: shared future-pool warming runs after a ready request and only when no foreground preparation was needed — preserves the request deadline and avoids delaying already-playable matches. No background work occurs on an idle site.
- Ruling: original avatars remain unchanged; new uploads use a source UUID revision so other viewers discover changes from fresh roster data without waiting for signed-URL expiry. A legacy path is still accepted.
- Follow-up: user authorized committing the completed hotfix locally, without pushing. Existing user skill files and generated caches stay outside this commit.
- Normal HMR investigation: `.next/trace` repeatedly identified `.playwright-mcp` and its console log as invalidation triggers. Added Tailwind `@source not` for that generated folder. Invalidation count stayed 235 across a deliberate probe write and browser reload; normal styling/navbar remained correct. This removes the dev loop without disabling HMR. Generated cache deletion was policy-blocked; retained backup is locally excluded from Git.
