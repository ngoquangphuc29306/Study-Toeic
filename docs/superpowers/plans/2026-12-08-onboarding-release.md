# Onboarding integration and release

Scope: integrate existing completed onboarding into latest main without reverting the Core Web Vitals/game hotfix. Preserve original working branch. User requested remaining onboarding after authorizing release to main.

- [x] Inspect source, merge against main in isolated checkout; preserve static shell, lazy dialogs, account guards and game routes.
- [x] Read Modern Web Guidance dialog/app-tour guidance.
- [x] Independent review found pending-core writes, stale async account writes, inherited overlays and missing native focus containment.
- [x] Guard starter seeding with synchronous lock, auth identity+generation before/after awaits; block until core success. Stop stale results and close onboarding on identity cleanup.
- [x] Opening Excel helper no longer writes collections/topics just to open a dialog; normal import UI retains destination controls.
- [x] Native modal dialogs provide focus/inert/Escape behavior; retain spotlight visuals and responsive fallback.
- [x] Guide/tour code loads when opened; preserve game route. Checklist means discovering game area, not falsely reporting played sessions.
- [x] Tests cover duplicate click and account-switch/ABA during seed; existing6 onboarding component/storage tests and app readiness tests pass.
- [x] Final full suite, typecheck/lint/build, independent re-review.
- [x] Browser: guide/AI clipboard/import transition, tour4steps/Escape/focus, mobile, account guide, no writes to real test account.
- [ ] Commit isolated changes, fast-forward main, push, wait for Vercel, verify production.

Limits: onboarding completion is user-scoped localStorage, therefore device/browser-local; not server-synced. Starter pack matching uses existing titles/words, no new database uniqueness migration. Cross-device simultaneous seeding is not atomic; consider server RPC if this becomes a real usage pattern.

Verification: full suite829 passed,1 skipped,0failed; typecheck/lint pass. Production build exits0 and retains static /app. Local standalone artifact copy warns EPERM for shared node_modules junction in this Windows checkout; normal next start3002 verified. Cloud deploy uses its normal dependency installation and must pass Vercel independently.

Browser checks on production-mode localhost3002: automatictour focus inside,14Tab presses staycontained,Escape closes, namedguide opens, replay4steps reachescompletion, mobile390×844fits, accountpagehelp opens. EmptyaccountAIguide→importopens explicitcollectioncreation modal; didnotcreate/save real account data. Reviewapproved allmajorfixes. ModernWebGuidance native dialogrecommendations shapedfocus/inert changes. Completionflagsremainbrowser-local. Final release will be verified via Vercel status+production guide.
