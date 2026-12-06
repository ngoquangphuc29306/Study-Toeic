# TOEIC Exam Practice UI/UX Refactor — Phase 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify the TOEIC exam practice feature on a cohesive design-token and motion system grounded in Operate-mode craft and Emil Kowalski's Design Engineering principles: GPU-only easing primitives, ambient 2px progress bar, tactile press states, smooth drawer/modal/origin-aware popover entrances, grouped Annotator toolbar with instant-subsequent tooltips, and celebration stagger on the Result page.

**Architecture:** Define custom easing tokens (`--ease-out`, `--ease-in-out`, `--ease-drawer`) and GPU-composited motion classes (`transform`/`opacity` only, `@starting-style` progressive enhancement, `prefers-reduced-motion: reduce`, `@media (hover: hover)` gating) in `app/globals.css`, and extend `features/toeic-tests/styles/toeicPrototypeTokens.ts`. Apply these tokens across workspace controls, overlays, Annotator toolbar, and Result metrics without altering any business logic or service contracts.

**Tech Stack:** Next.js 15, React 19, TypeScript 5.9, Tailwind CSS v4, CSS `@starting-style`, Lucide React, Vitest 4 + jsdom.

**Spec:** Conversation UI/UX Audit Report (Section 4 Motion Table & Phase 3: Design Tokens & Motion Polish) — 2026-12-06.

## Global Constraints

- **GPU-only motion:** Animate ONLY `transform` and `opacity` (plus lightweight color/border/shadow transitions). Zero `transition: all`, zero `width`/`height`/`padding` animations.
- **No keyboard-action animations:** Keyboard answer selection (`1-4`/`A-D`) and question stepping (`←`/`→`) must remain instant (0ms).
- **Duration discipline:** Interactive UI transitions stay within `125ms–250ms`; drawers up to `260ms` (with faster exit where applicable); never animate from `scale(0)` (minimum `scale(0.96)`).
- **Touch & Reduced Motion safety:** Gate hover elevation/scale behind `@media (hover: hover) and (pointer: fine)` and preserve `prefers-reduced-motion: reduce`.
- Do not add new runtime dependencies. All Vitest, ESLint, TypeScript, and `detect.mjs` gates must pass with 0 errors and 0 `gray-on-color` warnings.

## Review Focus

- **Hover stickiness on touch devices & `transition: all` regression:** `.soft-card` in `app/globals.css` must not use `transition: all`, and hover lift must be gated under `@media (hover: hover) and (pointer: fine)`.
- **GPU progress bar math at 0 / partial / 100%:** `scaleX(answeredCount / totalQuestions)` must guard against `totalQuestions === 0` (no `NaN` or `Infinity`) and clamp to `[0, 1]`.
- **Origin-aware `LookupPopup` placement:** When positioned below selected text, `transformOrigin` must be `top left`; when flipped above selected text, `transformOrigin` must be `bottom left`.
- **Instant-subsequent tooltip timer cleanup in `ToeicAnnotatorToolbar`:** Moving quickly across toolbar buttons must show the first tooltip after `300ms`, subsequent adjacent tooltips immediately (`0ms`), and clear timers cleanly on unmount/pointerleave without state updates after unmount.
- **Result page stagger non-blocking:** Staggered `ResultMetric` cards on `ToeicAttemptResultPage` must remain immediately clickable/readable (`pointer-events` never blocked) and collapse cleanly under `prefers-reduced-motion: reduce`.

---

## File Structure

- **Modify:** `app/globals.css` — add `--ease-out`, `--ease-in-out`, `--ease-drawer`, fix `.soft-card` (`transition: all` removed + hover media query), add `.toeic-pressable`, `.toeic-option`, `.toeic-backdrop`, `.toeic-modal-panel`, `.toeic-drawer-right`, `.toeic-popover`, `.toeic-feedback-enter`, `.toeic-result-stagger`.
- **Modify:** `features/toeic-tests/styles/toeicPrototypeTokens.ts` — integrate `toeic-pressable` and unified button/tab tokens.
- **Create:** `features/toeic-tests/styles/toeicMotionCss.test.ts` — static contract test asserting easing tokens, no `transition: all`, hover media query, and reduced-motion support.
- **Modify:** `features/toeic-tests/components/ToeicAttemptWorkspace.tsx` — add 2px GPU `scaleX` progress bar under header, GPU `translate-x-4` switch thumb, `toeic-option` & `toeic-pressable` tactile press states, unify button tokens.
- **Modify:** `features/toeic-tests/components/ToeicPracticeFeedbackPanel.tsx` — add `toeic-feedback-enter` gentle entrance.
- **Create:** `features/toeic-tests/components/ToeicAttemptWorkspace.phase3.test.tsx` — progress bar `aria-valuenow` & `scaleX`, GPU switch class, tactile press classes.
- **Modify:** `features/toeic-tests/components/ToeicQuestionDrawer.tsx`, `workspace/ToeicNotesDrawer.tsx`, `ToeicSubmitDialog.tsx`, `ToeicAbandonDialog.tsx`, `ToeicMediaView.tsx`, `workspace/ToeicShortcutsPopover.tsx`, `ToeicPracticeDictionary.tsx` — apply drawer/modal/origin-aware popover motion classes + empty-filter state in `ToeicQuestionDrawer`.
- **Create:** `features/toeic-tests/components/ToeicMotionSurfaces.test.tsx` — verify motion classes, `ToeicQuestionDrawer` empty-filter message, and origin-aware `transformOrigin` in `LookupPopup`.
- **Modify:** `features/toeic-tests/components/ToeicAnnotatorToolbar.tsx` — 3-group visual layout, distinct clear-all icon, instant-subsequent tooltip group.
- **Create:** `features/toeic-tests/components/ToeicAnnotatorToolbar.test.tsx` — first-hover 300ms delay, adjacent-hover 0ms instant tooltip, distinct delete controls.
- **Modify:** `features/toeic-tests/components/ToeicAttemptResultPage.tsx` — apply `.toeic-result-stagger` (`0/40/80/120ms`) to the 4 `ResultMetric` cards.
- **Create:** `features/toeic-tests/components/ToeicAttemptResultPage.test.tsx` — verify stagger classes and `animationDelay` on the 4 metric cards.

---

### Task 1: Motion Primitives & CSS Easing System (`globals.css` + `toeicPrototypeTokens.ts`)

**Files:**
- Modify: `app/globals.css`
- Modify: `features/toeic-tests/styles/toeicPrototypeTokens.ts`
- Create: `features/toeic-tests/styles/toeicMotionCss.test.ts`

**Interfaces:**
- Produces: CSS custom properties `--ease-out`, `--ease-in-out`, `--ease-drawer`; utility classes `.toeic-pressable`, `.toeic-option`, `.toeic-backdrop`, `.toeic-modal-panel`, `.toeic-drawer-right`, `.toeic-popover`, `.toeic-feedback-enter`, `.toeic-result-stagger`; updated `toeicPrototype` tokens.

- [ ] **Step 1: Write the failing CSS contract test**

Create `features/toeic-tests/styles/toeicMotionCss.test.ts` reading `app/globals.css`:
- Assert it defines `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` and `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.
- Assert it does NOT contain `transition: all`.
- Assert `.soft-card:hover` is wrapped inside `@media (hover: hover) and (pointer: fine)`.
- Assert `.toeic-pressable`, `.toeic-modal-panel`, `.toeic-drawer-right`, `.toeic-popover`, `.toeic-feedback-enter`, `.toeic-result-stagger` exist and none animate from `scale(0)`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --configLoader native features/toeic-tests/styles/toeicMotionCss.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `app/globals.css` & `toeicPrototypeTokens.ts`**

- Add `--ease-out`, `--ease-in-out`, `--ease-drawer` to `:root`.
- Replace `.soft-card` `transition: all 0.25s ...` with explicit `transform`, `box-shadow`, `border-color` transitions and wrap `.soft-card:hover` in `@media (hover: hover) and (pointer: fine)`.
- Add the `.toeic-*` motion classes using GPU-only `transform`/`opacity` and `@starting-style` (keeping `@media (prefers-reduced-motion: reduce)` intact).
- Update `toeicPrototype.primaryButton`, `secondaryButton`, `iconButton` to include `toeic-pressable`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run --configLoader native features/toeic-tests/styles/toeicMotionCss.test.ts`
Expected: PASS.

---

### Task 2: Ambient 2px Progress Bar, GPU Switch & Tactile Press States

**Files:**
- Modify: `features/toeic-tests/components/ToeicAttemptWorkspace.tsx`
- Modify: `features/toeic-tests/components/ToeicPracticeFeedbackPanel.tsx`
- Create: `features/toeic-tests/components/ToeicAttemptWorkspace.phase3.test.tsx`

**Interfaces:**
- Consumes: `.toeic-pressable`, `.toeic-option`, `.toeic-feedback-enter`, `toeicPrototype` tokens.
- Produces: Header-bottom 2px progress bar (`role="progressbar"`, `scaleX`), GPU `translate-x-4` immediate-feedback switch, tactile press classes on buttons & answer options.

- [ ] **Step 1: Write the failing tests**

Create `features/toeic-tests/components/ToeicAttemptWorkspace.phase3.test.tsx`:
- Test 1 (`renders 2px GPU progressbar that updates aria-valuenow and scaleX when an answer is selected`): mount a 2-question Part 5 Practice session, assert `[role="progressbar"]` has `aria-valuenow="0"`, `aria-valuemax="2"`, `scaleX(0)`; click option A → assert `aria-valuenow="1"` and `scaleX(0.5)`.
- Test 2 (`toggles immediate-answer switch using GPU translate-x-4 instead of layout justify-end`): assert switch thumb uses `translate-x-4` when `aria-checked="true"` and `translate-x-0` when toggled off.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicAttemptWorkspace.phase3.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement progress bar, GPU switch, tactile press & feedback entrance**

- In `ToeicAttemptWorkspace.tsx`:
  - Compute `progressRatio = session.totalQuestions > 0 ? Math.min(1, Math.max(0, answeredCount / session.totalQuestions)) : 0`.
  - Render `<div role="progressbar" aria-label="Tiến độ trả lời" aria-valuemin={0} aria-valuemax={session.totalQuestions} aria-valuenow={answeredCount} className="h-0.5 w-full overflow-hidden bg-pink-100/80"><div className="h-full w-full origin-left bg-[#EC4899] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]" style={{ transform: \`scaleX(${progressRatio})\` }} /></div>` at the bottom edge of `<header>`.
  - Update *"Hiện đáp án ngay"* switch thumb to use `transform` (`translate-x-4` vs `translate-x-0` with `transition-transform duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)]`) instead of `justify-end`.
  - Add `toeic-option` to `AnswerOptions` buttons and `toeic-pressable` to navigation, flag, part-tab, and submit buttons.
- In `ToeicPracticeFeedbackPanel.tsx`: add `toeic-feedback-enter` to the feedback `<section>`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicAttemptWorkspace.phase3.test.tsx`
Expected: PASS.

---

### Task 3: Drawer, Modal & Origin-Aware Popover Transitions + Drawer Empty State

**Files:**
- Modify: `features/toeic-tests/components/ToeicQuestionDrawer.tsx`
- Modify: `features/toeic-tests/components/workspace/ToeicNotesDrawer.tsx`
- Modify: `features/toeic-tests/components/ToeicSubmitDialog.tsx`
- Modify: `features/toeic-tests/components/ToeicAbandonDialog.tsx`
- Modify: `features/toeic-tests/components/ToeicMediaView.tsx`
- Modify: `features/toeic-tests/components/workspace/ToeicShortcutsPopover.tsx`
- Modify: `features/toeic-tests/components/ToeicPracticeDictionary.tsx`
- Create: `features/toeic-tests/components/ToeicMotionSurfaces.test.tsx`

**Interfaces:**
- Consumes: `.toeic-drawer-right`, `.toeic-modal-panel`, `.toeic-backdrop`, `.toeic-popover`.

- [ ] **Step 1: Write the failing tests**

Create `features/toeic-tests/components/ToeicMotionSurfaces.test.tsx`:
- Test 1 (`applies drawer motion class and renders polite empty state when filter matches 0 questions`): mount `ToeicQuestionDrawer` with `initialFilter="flagged"` and 0 flagged questions → assert `dialog` has `toeic-drawer-right` and renders empty message `"Không có câu hỏi nào khớp bộ lọc."`.
- Test 2 (`applies modal scale-in and backdrop fade classes to SubmitDialog and AbandonDialog`): mount both open → assert `.toeic-modal-panel` and `.toeic-backdrop`.
- Test 3 (`sets origin-aware transformOrigin on LookupPopup based on above/below placement`): mount `ToeicPracticeDictionary` with a mocked selection near the top vs bottom of viewport → assert popup has `toeic-popover` and `style.transformOrigin` of `top left` (below) or `bottom left` (above).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicMotionSurfaces.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Apply motion classes & origin-aware popover transforms**

- Add `toeic-drawer-right` to `ToeicQuestionDrawer` `<dialog>` and `ToeicNotesDrawer` `<aside>` (+ `toeic-backdrop` on Notes backdrop).
- In `ToeicQuestionDrawer`: compute whether any question matches the active filter; if 0 match, render a centered empty-state message `"Không có câu hỏi nào khớp bộ lọc."` with a `"Xem tất cả"` reset button. Also upgrade active pill count contrast to `text-white/95`.
- Add `toeic-backdrop` + `toeic-modal-panel` to `ToeicSubmitDialog`, `ToeicAbandonDialog`, and `ToeicMediaView` zoomed image lightbox.
- Add `toeic-popover` + directional `origin-*` to `ToeicShortcutsPopover`.
- In `ToeicPracticeDictionary` `LookupPopup`: add `toeic-popover` and set `popup.style.transformOrigin = fitsBelow ? 'top left' : 'bottom left'` inside `position()`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicMotionSurfaces.test.tsx`
Expected: PASS.

---

### Task 4: Grouped Annotator Toolbar with Instant-Subsequent Tooltips & Result Stagger

**Files:**
- Modify: `features/toeic-tests/components/ToeicAnnotatorToolbar.tsx`
- Create: `features/toeic-tests/components/ToeicAnnotatorToolbar.test.tsx`
- Modify: `features/toeic-tests/components/ToeicAttemptResultPage.tsx`
- Create: `features/toeic-tests/components/ToeicAttemptResultPage.test.tsx`

**Interfaces:**
- Produces: Instant-subsequent tooltip group inside `ToeicAnnotatorToolbar` (300ms initial delay, 0ms when switching between adjacent buttons), 3 clear tool groups + distinct clear-all icon (`RotateCcw` / `Eraser` vs `Trash2`), and staggered `ResultMetric` entrance on `ToeicAttemptResultPage`.

- [ ] **Step 1: Write the failing tests**

Create `features/toeic-tests/components/ToeicAnnotatorToolbar.test.tsx`:
- Test 1 (`delays first tooltip by 300ms and shows subsequent adjacent tooltip instantly at 0ms`): hover `"Highlight"`, assert tooltip not visible at 100ms, visible at 300ms; move pointer to `"Gạch chân"` → assert `"Gạch chân"` tooltip appears immediately (0ms).
- Test 2 (`visually groups tools with separators and distinguishes delete-selected vs clear-all-question buttons`): assert 2+ visual group dividers (`role="separator"`) and distinct icons/labels for `"Xóa annotation đã chọn"` vs `"Xóa tất cả đánh dấu câu này"`.

Create `features/toeic-tests/components/ToeicAttemptResultPage.test.tsx`:
- Test 1 (`renders 4 ResultMetric cards with non-blocking stagger classes and 0/40/80/120ms delays`): mock `getToeicAttemptResult`, assert 4 `[data-toeic-result-metric]` cards have `toeic-result-stagger` and `animationDelay` of `0ms`, `40ms`, `80ms`, `120ms`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicAnnotatorToolbar.test.tsx features/toeic-tests/components/ToeicAttemptResultPage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement Annotator Toolbar grouping/tooltips & Result Metric stagger**

- In `ToeicAnnotatorToolbar.tsx`:
  - Track `hoveredLabel` + `tooltipWarm` state with a 300ms open timer (skipped when `tooltipWarm` is true) and a 150ms cooldown on toolbar `onPointerLeave` (cleared on unmount).
  - Render a clean floating tooltip (`role="tooltip"`, `pointer-events-none`, positioned right of the hovered button) on hover/focus.
  - Organize buttons into 3 semantic groups separated by `<div role="separator" className="my-1 h-px w-8 bg-pink-100" />`:
    1. Chọn & Đánh dấu (`Hand`, `Highlighter`, `Underline`, `PenLine`, `Eraser`)
    2. Chú thích & Hình (`Type`, `StickyNote`, `Square`, `ArrowUpRight`, `Palette`)
    3. Lịch sử & Quản lý (`Undo2`, `Redo2`, `Eye`, `Trash2` xóa mục chọn, `RotateCcw` xóa tất cả câu hiện tại, `BookOpen`).
- In `ToeicAttemptResultPage.tsx`:
  - Add `index` prop (`0..3`) to `ResultMetric`, applying `toeic-result-stagger`, `data-toeic-result-metric`, and `style={{ animationDelay: \`${index * 40}ms\` }}`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicAnnotatorToolbar.test.tsx features/toeic-tests/components/ToeicAttemptResultPage.test.tsx`
Expected: PASS.

---

### Task 5: Final Phase 3 Verification Gate & Independent Code Review

- [ ] Run `npx vitest run --configLoader native features/toeic-tests` — all suites PASS.
- [ ] Run `npx eslint features/toeic-tests/components` — 0 errors.
- [ ] Run `npx tsc --noEmit --incremental false` — 0 errors.
- [ ] Run `node .agents/skills/impeccable/scripts/detect.mjs --json features/toeic-tests/components` — 0 `gray-on-color` warnings.
- [ ] Dispatch independent `pro` Code Reviewer against **Review Focus**; fix any Critical/Important findings and re-verify before commit.
