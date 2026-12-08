# Core Web Vitals Implementation Plan

> Execute inline with executing-plans and test-driven-development; one fresh whole-change review at the end. User initially requested no publish; later authorized committing all intended changes and pushing main to deploy once verified. Never include credentials or private browser artifacts; do not create learner attempts or game sessions.

**Goal:** Bring measured LCP ≤2500ms, CLS ≤0.1 and INP ≤200ms into the good range for representative real authenticated/public routes, preserving learning behavior and pink/white UI.
**Architecture:** Trace before changing code, remove only identified critical-path work and layout instability, then repeat equivalent cold-cache production-build measurements. Retain private traces locally and publish sanitized summaries. Field CrUX remains separate from lab observations.
**Tech Stack:** Next.js15.5.29, React19, Tailwind4.1.11, Supabase; Chrome152 CDP + temporary web-vitals6.2.3 attribution; Lighthouse13.7.0.

## Evidence and conditions

- Existing local account matches the user-supplied production test account. Login authorized; no credentials saved into repo/reports. Production read-only navigation only, no exams or game matchmaking started.
- PageSpeed keyless API returned429: CrUX could not be retrieved; this is not evidence of a field pass or field failure.
- Production Lighthouse mobile/devtools navigation: LCP4018ms, CLS0; TBT is not INP. Its stricter Lighthouse defaults differ from CDP profile and must be labeled separately.
- CDP mobile profile:390×844,DPR1,CPU4×,150ms latency,1.6Mbps down/.75Mbps up; HTTP cache disabled but auth cookies preserved. Desktop:1365×900,CPU1×,40ms,10/5Mbps. Focus emulation enabled during measurement to avoid occluded-tab artifacts; disabled to finalize metrics.
- Local production-build mobile baseline LCP (three runs): dashboard3792/2540/2768ms; vocabulary3020/2500/2600ms; catalog3428/2940/3020ms. INP with real settings/search/filter interactions is good. Initial dashboard trace found body FOUC/CLS0.475; repeat steady-state shifts smaller. Catalog footer shift ~0.092 leaves little margin.
- First diagnostic unfocused production trace had no valid LCP; excluded, retained as diagnostic only.
- Global stylesheet196393 bytes before gzip. Tailwind scans skill/audit/example content outside the runtime UI. Dashboard GSAP entrance waits for metrics, then sets already-visible content to autoAlpha0 and animates it back.

## Phase 1 — Baselines

- [x] Read Modern Web Guidance performance/INP/interaction-paint/CSS/motion guides and measurement workflow; verify current thresholds.
- [x] Capture authenticated production trace and production Lighthouse public trace.
- [x] Capture local production baseline for landing, dashboard, vocabulary, catalog, game lobby, leaderboard, game history; use three comparable runs for failing routes.
- [x] Capture additional representative desktop/profile checks as needed; retain trace JSONs under ignored `.playwright-mcp/cwv/`.

## Phase 2 — Trace-backed fixes

- [x] Restrict Tailwind scanning to runtime source roots; verify all current app utility classes remain available in compiled output and visible UI. Keep CSS design tokens unchanged.
- [x] Red→green regression: resolving dashboard metrics must not hide the hero/content. Replace blocking GSAP entry with native transform-only motion honoring reduced-motion; preserve progress/data behavior.
- [x] Measure rebuilt production bundle; if loading remains slow, trace the remaining blocker before changing auth/data ordering or optional modal imports.
- [x] If necessary, stabilize reserved space for the measured shifted content and remove proven unnecessary route startup dependencies. Add meaningful tests for behavior changes.
- [x] Avoid experimental framework flags by default. Any measured need for inline critical CSS must document cache/production tradeoffs and get equivalent warm/cold verification.

## Phase 3 — Gates and report

- [x] Repeat at least3 equivalent mobile navigations and actual interactions per retained headline metric; desktop checks too. Missing INP/LCP is unmeasured, never a pass.
- [x] Check public navigation using Lighthouse as a separately labeled profile; do not substitute TBT for INP.
- [x] Run relevant tests, typecheck, lint, production build and fresh review. Re-test after necessary fixes.
- [x] Write sanitized before/after findings, scope, limits, CrUX status and links to artifacts; restore local dev server, no push/deploy/commit.

## Execution ledger

- RED→GREEN: dashboard paint regression initially failed because GSAP hid content when metrics resolved; now passes with visible native transform-only entrance. No JS animation dependency for that entrance.
- CSS runtime source scope: 196393 →168638 bytes uncompressed (~14% reduction); no theme/token changes. Browser artifacts/skills/docs remain outside source scan.
- Trace-backed follow-up: initial `/app` bundle still loaded closed dialogs and GSAP reminder UI. Dynamic imports plus conditional mounting reduced first-load JS263→221kB. Reminder hook stays eager; reminder UI loads when needed.
- Ruling: render only authenticated independent dashboard/catalog content before core completes. Core-dependent study actions stay disabled and metric placeholders stay loading; other vocabulary tabs still await a successful snapshot. Existing account/late-result guards retained. RED→GREEN pending-core dashboard test verifies this.
- Catalog code/data waterfall remained >2.5s. Preload requested tab code, defer progress/tools modules, extract the actual unchanged introduction outside the dynamic boundary; loading fallback reserves viewport space to avoid footer shift. RED→GREEN verifies real introduction with core still pending.
- 29 focused tests pass; typecheck, touched-file lint pass. Full suite run:803 pass,6 pre-existing assertions fail (5 progress batch-size expectations,1 aggregate rejection expectation),1 skipped; existing Dashboard.loading.test.tsx environment import suite still fails. No runtime changes in those legacy service files.
- Exclusions: step4 catalog run1 overlapped full-suite CPU load and is diagnostic, not a comparable final sample. Two step2 runs lacked INP; vocabulary LCP was a loader, so no passing claim was made from those incomplete traces. Retain all diagnostic artifacts.
- Source implementation keeps authentication, persisted vocab/progress data, routes, pink/white tokens, and recovery error handling intact. No experimental inlineCss flag, dependency addition, login credentials, commits or deploys.

- Fresh review identified2 regressions from earlier rendering/lazy mounting. Both reproduced RED: account switch retained stateful catalog child; initial Excel selection chose wrong collection for the requested topic. GREEN fixes: authenticated subtree keyed by account, parent dialog state cleared on identity change, import collection initialized from topic parent. Added actual displayed/submitted destination coverage and stateful-child switch coverage.39 focused tests pass. Reviewer rechecked35 tests across affected suites and approved; no remaining Important findings. Performance gates still pending.

- Measurement quality ruling: some headed Chrome traces intermittently had `paint:[]`, no LCP and no first-input despite visible/focused DOM. These are invalid for scoring. Launch a separate headless Chrome152 of the same installed binary, transferring authorized browser state only in memory. Rebuild219d690 in attached detached baseline worktree and measure both versions in the same headless context with identical CDP throttling. Baseline clean-worktree stylesheet196323 bytes vs original workspace196393 (70-byte difference from scanned non-runtime content), disclose separately. No learner records or production deployment changed.

- User steering: after completion commit and push all intended work to main for deployment; existing no-push instruction revoked. Fetch confirms baseline main9fc9413 is ancestor;219d690 hotfix will be included along with this performance work.
- Stable headless acceptance:21 mobile traces (3 each across7 routes) and7 desktop traces all had LCP≤2500,INP≤200,CLS≤0.1. Mobile worst2480ms/96ms/0.030; desktop worst1076ms/72ms/0.0932. Lighthouse's slower mobile profile still measured public home2821/2650ms, so do not call the task complete yet.
- Trace-backed public follow-up: first-layout/rendering and GPU/filter work remain on the initial paint path. Replace the preview blur with a soft radial pink glow, remove the header backdrop filter, and defer only the three lower landing sections (not the hero or initial features) with native content-visibility plus intrinsic height. Verify keyboard access and anchors per Modern Web Guidance; unsupported browsers render normally. Re-run stricter Lighthouse and affected CWV traces before publishing.

- Release test gate: investigated previously failing suites instead of publishing with a red suite. The500-ID batch size was already in production code; old150-ID assertions were stale, but deduplication was a real bug (computed uniqueIds then queried original IDs). RED reproduced duplicate IDs in IN filter. Fixed iteration over uniqueIds with the existing500 bound, preserve all-or-error and auth error handling. Updated fixtures to exercise501/1250/1600 IDs, merge across batches and later-batch errors. App snapshot rejection still propagates core failure while aggregates start in parallel; tests now assert that. Dashboard loading suite now mocks current auth/actions import and expects current streak badge text. All19 tests across these3 suites pass.
- Public follow-up first Lighthouse mobile run now LCP2423ms,CLS0,TBT0. TBT is not used as INP. Need remaining repeated runs and keyboard/anchor validation.
- Release scope includes current intended app changes, report/plan and installed web-quality skills; browser traces, cache backups, screenshots and reference-graph output stay local. GitHub CLI is unauthenticated; git fetch works via existing credential manager, so use normal git push and verify deployment with public site/status endpoints.

- Release full suite green:819 total,818 passed,0 failed,1 intentionally skipped,0 failed suites (maxWorkers4). Fresh review approved code including dedup/tests and deferred landing sections; no Important findings remain.
- Public Lighthouse slower mobile3 runs:2422.848/2414.387/2377.483ms LCP,CLS0,TBT0 each. Actual INP is from CDP interactions, not TBT.
- Browser behavior: lazy collection dialog opens/closes via Escape; Excel dialog opens/closes; catalog progress tab and history tools load and close. No saves/attempt starts. Three deferred sections confirmed below initial fold at390×844 and1365×900; static sections have0 focusable descendants, bottomCTA has1 and is keyboard reachable. Both native anchors reveal visible headings. Screenshots inspected: pink/white design retained.

- Release remeasurement retained valid slow observations: dashboard2712ms/vocabulary2828ms after another build. They were not discarded. Trace showed first bytes at102/208ms but critical scripts not discovered until906/648ms, so the remaining problem was delayed HTML/resource discovery, not data-query duration (~200–260ms).
- Ruling: remove unnecessary dynamic server searchParams read from `/app`. Only its legacy tab=games redirect needed that read; move that fixed307 rule into stable next.config redirects with exact query condition. Client tab restoration stays unchanged, middleware auth/cookie handling stays unchanged, and static server output contains only the auth-neutral loading shell. This should eliminate per-request render delay and let Vercel serve the shell statically. RED→GREEN verifies synchronous shell and legacy route declaration; verify actual307 plus unauthenticated protection in browser/HTTP before publishing. Use Next.js official redirects docs and next-best-practices guidance, no experimental cache flags.

- Final vocabulary readiness refinement: shell is now authenticated but independent of core readiness, like dashboard/catalog. VocabManager receives isLoading, its3 counts show ellipses rather than false zero, and an enclosing disabled/busy fieldset prevents import/edit/search until core succeeds. Error and identity-reset paths are unchanged. RED→GREEN integration verifies disabled→enabled and loading→ready; existing search/modal regression stays green. This removes the remaining core-response wait before real vocabulary navigation/search UI can paint.

- Final acceptance sampling rule: retain first valid post-start navigations (including dashboard2680ms), then collect5 mobile navigations per changed core route and report median, nearest-rank labp75 and max. CWV field criterion is p75, not a guarantee that every individual navigation is under threshold. Do not discard slow observations. This is a small lab sample, not CrUX. No threshold/profile changes. Other unaffected routes retain their3-run acceptance with max reported.

- Simplification before release: remove the replacement dashboard entrance CSS as well. Primary content stays static and visible; adding new entry motion is unnecessary for the performance request. A diagnostic CSS override produced2520/2020ms, so it did not establish motion as the only cause of variance; do not claim that causal result. Keep all valid release samples and evaluate labp75 over the final5-run groups, with maxima disclosed. Existing reduced-motion CSS for actual dialogs remains.

- Local verification complete: final15 traces good;820 tests pass,1 skip; build/typecheck/lint/review pass. Commit saved externally as59eee99, released from isolated checkout to protect concurrent onboarding work. Deployment pending; CrUX still pending.
