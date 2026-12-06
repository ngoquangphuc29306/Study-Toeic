# TOEIC Exam Practice UI/UX Refactor — Phase 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the TOEIC exam/practice workspace layout, navigation controls, keyboard ergonomics, and notes workflow: adaptive 1-column Part 5 + resizable 2-column split pane for Part 3/4/6/7, touch-friendly Question Drawer with sticky footer & active filter pills, clickable review jumps from Submit Dialog, conflict-free audio/workspace keyboard shortcuts with a Shortcuts Popover, and a non-squishing Notes Slide-over Drawer.

**Architecture:** Extract three focused UI components under `features/toeic-tests/components/workspace/` (`ToeicSplitPaneLayout`, `ToeicShortcutsPopover`, `ToeicNotesDrawer`) so `ToeicAttemptWorkspace.tsx` shrinks instead of growing. Enhance `ToeicQuestionDrawer`, `ToeicSubmitDialog`, and `ToeicMediaView` in place with backward-compatible optional props. Keep all existing service/autosave/media-policy/submission contracts untouched.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript 5.9, Tailwind CSS v4, Lucide React, Vitest 4 + jsdom (`features/synonym-practice/components/test-utils/dom`).

**Spec:** Conversation UI/UX Audit Report (Phase 2: Layout, Controls & Keyboard) — 2026-12-06.

## Global Constraints

- Preserve all existing TOEIC attempt, autosave, media playback, navigation policy, and submission service contracts.
- Do not add new runtime dependencies.
- All Vitest tests (`npx vitest run --configLoader native features/toeic-tests`), ESLint (`npx eslint features/toeic-tests/components`), and TypeScript (`npx tsc --noEmit --incremental false`) must pass with 0 errors.
- `node .agents/skills/impeccable/scripts/detect.mjs --json features/toeic-tests/components` must maintain **0 `gray-on-color` warnings**.
- Never animate keyboard-initiated actions; keep all interactive controls keyboard-accessible (Tab, Enter, Space, Escape, Arrow keys where appropriate).

## Review Focus

- **Split-pane drag boundaries & corrupted `localStorage`:** Dragging the divider past viewport edges or loading invalid/NaN values from `localStorage` must clamp safely between `32%` and `68%` (default `55%`), and never crash in SSR or private browsing when `localStorage` throws.
- **Submit Dialog → Question Drawer filter handoff:** Clicking `"Chưa trả lời"` or `"Đã đánh dấu"` in `ToeicSubmitDialog` must close the submit dialog, open `ToeicQuestionDrawer` with that filter active, and reset the filter cleanly when the drawer is closed and reopened normally.
- **Audio `Space` / `[` / `]` shortcuts inside inputs & dialogs:** Pressing `Space`, `[`, or `]` while typing in Notes (`contentEditable`), Dictation (`textarea`), or any open modal/dialog must NOT play/pause or seek the audio.
- **Accidental annotation wipe (`X` key removed):** Pressing `X` in Practice mode must never trigger `deleteCurrentQuestionAnnotations`; clearing annotations must remain an explicit toolbar button action.
- **Notes Drawer on laptop viewports (1024px–1440px):** Opening Notes must NOT shrink/squish the reading/question columns (`lg:pr-[390px]` removed); pressing `Escape` must close Notes and return focus cleanly without triggering workspace shortcuts.

---

## File Structure

- **Create:** `features/toeic-tests/components/workspace/ToeicSplitPaneLayout.tsx` — adaptive 1-col (no left content) / resizable 2-col split pane with `localStorage` persistence.
- **Create:** `features/toeic-tests/components/workspace/ToeicSplitPaneLayout.test.tsx` — single-column vs split-pane rendering, keyboard resize & clamping, corrupted storage fallback.
- **Modify:** `features/toeic-tests/components/ToeicQuestionDrawer.tsx` — `40×40px` tiles, active pill filter chips with counts, sticky footer slot, `initialFilter` prop.
- **Create:** `features/toeic-tests/components/ToeicQuestionDrawer.test.tsx` — `initialFilter`, filter pill toggle, sticky footer structure, tile sizing.
- **Modify:** `features/toeic-tests/components/ToeicSubmitDialog.tsx` — clickable `"Chưa trả lời"` & `"Đã đánh dấu"` cards via `onReviewUnanswered` / `onReviewFlagged`.
- **Create:** `features/toeic-tests/components/ToeicSubmitDialog.test.tsx` — clickable review triggers when count > 0, non-interactive when count === 0.
- **Modify:** `features/toeic-tests/components/ToeicMediaView.tsx` — replace `Ctrl`/`Shift` shortcuts with `Space` / `[` / `]` / `0`, add `+5s` forward button, height-preserving loading skeleton.
- **Create:** `features/toeic-tests/components/ToeicMediaView.shortcuts.test.tsx` — `Space` play/pause, `[` / `]` seek ±5s, ignored inside textarea/dialog, skeleton rendering.
- **Create:** `features/toeic-tests/components/workspace/ToeicShortcutsPopover.tsx` — compact `?` button + accessible shortcuts reference popover.
- **Create:** `features/toeic-tests/components/workspace/ToeicShortcutsPopover.test.tsx` — toggle open/close, Escape dismiss, mode-aware shortcut list.
- **Create:** `features/toeic-tests/components/workspace/ToeicNotesDrawer.tsx` — right slide-over drawer with backdrop, `Escape` dismiss, WCAG AA `bg-amber-700` active scope tab.
- **Create:** `features/toeic-tests/components/workspace/ToeicNotesDrawer.test.tsx` — open/close, Escape dismiss, scope switch, backdrop click.
- **Modify:** `features/toeic-tests/components/ToeicAttemptWorkspace.tsx` — wire all Phase 2 components, remove `X` destructive shortcut & `lg:pr-[390px]`, apply Flag/Option disabled styles.
- **Create:** `features/toeic-tests/components/ToeicAttemptWorkspace.phase2.test.tsx` — integration tests for Part 5 single-col, Part 7 split pane, Submit→Drawer filter jump, `X` no-op, Notes drawer overlay.

---

### Task 1: Adaptive Layout & Resizable Split Pane (`ToeicSplitPaneLayout`)

**Files:**
- Create: `features/toeic-tests/components/workspace/ToeicSplitPaneLayout.tsx`
- Create: `features/toeic-tests/components/workspace/ToeicSplitPaneLayout.test.tsx`

**Interfaces:**
- Consumes: `ReactNode` (`left`, `right`), `hasLeftContent: boolean`, `desktopHeightClass: string`
- Produces:
  - `export function ToeicSplitPaneLayout(props: { hasLeftContent: boolean; left: ReactNode; right: ReactNode; desktopHeightClass: string; storageKey?: string }): JSX.Element`

- [ ] **Step 1: Write the failing unit tests**

Create `features/toeic-tests/components/workspace/ToeicSplitPaneLayout.test.tsx` (`// @vitest-environment jsdom`):
- Test 1 (`renders centered single-column layout without separator when hasLeftContent is false`): mount with `hasLeftContent={false}`, assert `[role="separator"]` is `null`, left slot is not rendered, right slot is rendered inside a centered `max-w-3xl` container.
- Test 2 (`renders split pane with keyboard-resizable separator clamped between 32 and 68`): mount with `hasLeftContent={true}`, assert `[role="separator"]` has `aria-valuenow="55"`. Dispatch `ArrowLeft` → `aria-valuenow="52"`. Set `localStorage` to `"999"` and remount → clamped to `"68"`. Set `localStorage` to `"bad"` → falls back to `"55"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --configLoader native features/toeic-tests/components/workspace/ToeicSplitPaneLayout.test.tsx`
Expected: FAIL — module `./ToeicSplitPaneLayout` does not exist.

- [ ] **Step 3: Implement `ToeicSplitPaneLayout.tsx`**

Create `features/toeic-tests/components/workspace/ToeicSplitPaneLayout.tsx`:
- Constants: `DEFAULT_RATIO = 55`, `MIN_RATIO = 32`, `MAX_RATIO = 68`, `STEP = 3`, `DEFAULT_STORAGE_KEY = 'toeic.workspace.splitRatio'`.
- Pure helper `clampRatio(value: number)` and safe `readStoredRatio(key)` wrapped in `try/catch`.
- When `!hasLeftContent`: render `<div className="mx-auto w-full max-w-3xl bg-[#FFF7FA] p-4 sm:p-7">{right}</div>`.
- When `hasLeftContent`: render a flex container (`flex flex-col bg-white lg:flex-row ${desktopHeightClass}`):
  - Left `<section>` with inline `style={{ ['--toeic-left-pane' as string]: `${ratio}%` }}` and Tailwind `lg:w-[var(--toeic-left-pane)] lg:shrink-0 lg:overflow-y-auto` (so on mobile `< lg` it is full-width and stacks naturally!).
  - Desktop-only resize handle `<div role="separator" tabIndex={0} aria-orientation="vertical" aria-label="Điều chỉnh độ rộng khung đoạn đọc" aria-valuemin={32} aria-valuemax={68} aria-valuenow={ratio} ... />` (`hidden lg:flex w-2 shrink-0 cursor-col-resize ...`) supporting pointer drag (`setPointerCapture`) + `ArrowLeft`/`ArrowRight`/`Home`/`End` + double-click to reset to `55%`.
  - Right `<section>` with `min-w-0 flex-1 bg-[#FFF7FA] p-4 sm:p-7 lg:overflow-y-auto`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run --configLoader native features/toeic-tests/components/workspace/ToeicSplitPaneLayout.test.tsx`
Expected: PASS (2/2 tests passed).

---

### Task 2: Upgrade `ToeicQuestionDrawer` & `ToeicSubmitDialog`

**Files:**
- Modify: `features/toeic-tests/components/ToeicQuestionDrawer.tsx`
- Create: `features/toeic-tests/components/ToeicQuestionDrawer.test.tsx`
- Modify: `features/toeic-tests/components/ToeicSubmitDialog.tsx`
- Create: `features/toeic-tests/components/ToeicSubmitDialog.test.tsx`

**Interfaces:**
- Produces:
  - `export type ToeicQuestionDrawerFilter = 'current' | 'correct' | 'incorrect' | 'unanswered' | 'flagged' | 'answered';`
  - `ToeicQuestionDrawer` adds optional `initialFilter?: ToeicQuestionDrawerFilter | null` and renders `children` inside a sticky `<footer data-toeic-drawer-footer>` pinned below the scrollable list.
  - `ToeicSubmitDialog` adds optional `onReviewUnanswered?: () => void` and `onReviewFlagged?: () => void`.

- [ ] **Step 1: Write the failing tests for Drawer & SubmitDialog**

Create `features/toeic-tests/components/ToeicQuestionDrawer.test.tsx`:
- Test 1 (`applies initialFilter and highlights active filter pill`): mount with `initialFilter="unanswered"` on a 3-question session (1 answered, 2 unanswered). Assert only 2 question buttons render, and the `"Chưa làm"` filter pill has `aria-pressed="true"` and active pill class `bg-pink-600`.
- Test 2 (`renders 40px touch targets and keeps footer actions outside the scrollable list`): assert question tile has `h-10 w-10`, and `[data-toeic-drawer-footer]` is a sibling of the scrollable list containing the passed `children`.

Create `features/toeic-tests/components/ToeicSubmitDialog.test.tsx`:
- Test 1 (`invokes onReviewUnanswered and onReviewFlagged when counts > 0`): mount with `unanswered={3}`, `flagged={2}` and spies; click `"Chưa trả lời"` card and `"Đã đánh dấu"` card, assert each spy called once.
- Test 2 (`does not render clickable review buttons when counts are 0`): mount with `unanswered={0}`, `flagged={0}`, assert no review trigger buttons exist inside the `<dl>`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicQuestionDrawer.test.tsx features/toeic-tests/components/ToeicSubmitDialog.test.tsx`
Expected: FAIL — missing `initialFilter`, `h-10 w-10`, `[data-toeic-drawer-footer]`, and `onReviewUnanswered`/`onReviewFlagged`.

- [ ] **Step 3: Implement upgrades in `ToeicQuestionDrawer.tsx` & `ToeicSubmitDialog.tsx`**

In `ToeicQuestionDrawer.tsx`:
- Export `ToeicQuestionDrawerFilter` (= `Status`) and accept `initialFilter?: ToeicQuestionDrawerFilter | null` (initialize `useState<Status | null>(initialFilter ?? null)`).
- Widen drawer slightly to `w-80 max-w-full` so 5×40px tiles (`grid-cols-5 gap-2`) breathe comfortably.
- Render filter legend as tactile pill buttons showing live count per status (`aria-pressed={filter === status}`, active `border-pink-600 bg-pink-600 text-white`, inactive `border-[#FCE7F3] bg-white text-[#493B42] hover:bg-pink-50`).
- Change question tile classes from `size-8 rounded-sm` to `h-10 w-10 rounded-lg` with `tabular-nums`.
- Move `{children}` out of the scrollable `overflow-y-auto` div into a pinned `<footer data-toeic-drawer-footer className="shrink-0 border-t border-[#FCE7F3] bg-[#FFFCFD] p-3.5">{children}</footer>`.

In `ToeicSubmitDialog.tsx`:
- Add `onReviewUnanswered?: () => void` and `onReviewFlagged?: () => void` props.
- For `"Chưa trả lời"` (when `unanswered > 0 && onReviewUnanswered`) and `"Đã đánh dấu"` (when `flagged > 0 && onReviewFlagged`), render the tile as a `<button type="button">` with clear focus ring, hover feedback, and a small `"Xem →"` label.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicQuestionDrawer.test.tsx features/toeic-tests/components/ToeicSubmitDialog.test.tsx`
Expected: PASS (4/4 tests passed).

---

### Task 3: Conflict-Free Audio Shortcuts, `+5s` Seek, Audio Skeleton & `ToeicShortcutsPopover`

**Files:**
- Modify: `features/toeic-tests/components/ToeicMediaView.tsx:158-236`
- Create: `features/toeic-tests/components/ToeicMediaView.shortcuts.test.tsx`
- Create: `features/toeic-tests/components/workspace/ToeicShortcutsPopover.tsx`
- Create: `features/toeic-tests/components/workspace/ToeicShortcutsPopover.test.tsx`

**Interfaces:**
- Consumes: `ToeicMediaView` props unchanged; `ToeicShortcutsPopover` takes `{ mode: ToeicTestMode; isListening: boolean }`.
- Produces:
  - Audio Practice shortcuts: `Space` (play/pause), `[` (seek `-5s`), `]` (seek `+5s`), `0` (restart from `0s`), completely removing bare `Control`/`Shift` keyup listeners.
  - `ToeicMediaView` adds `seekBy(deltaSeconds: number)` and `+5s` button (`↷ 5s`) + height-preserving audio skeleton when loading.
  - `export function ToeicShortcutsPopover(props: { mode: ToeicTestMode; isListening: boolean }): JSX.Element`

- [ ] **Step 1: Write the failing tests**

Create `features/toeic-tests/components/ToeicMediaView.shortcuts.test.tsx`:
- Test 1 (`renders height-preserving skeleton while audio is loading`): mount with pending `mediaClient.get`, assert `[data-toeic-media-skeleton="audio"]` exists with `animate-pulse`.
- Test 2 (`handles Space, [, ], and 0 shortcuts in Practice audio and ignores bare Control/Shift or textarea focus`): mount with resolved audio URL, spy on `HTMLMediaElement.prototype.play`, dispatch `Space` → `play` called; dispatch `]` → `currentTime` advances `+5`; dispatch `[` → `currentTime` rewinds `-5`; dispatch `Control` keydown+keyup → `play` NOT called again; focus a `<textarea>` and dispatch `Space` → ignored.

Create `features/toeic-tests/components/workspace/ToeicShortcutsPopover.test.tsx`:
- Test 1 (`opens shortcuts popover on click, shows mode-appropriate keys, and closes on Escape`): mount with `mode="practice" isListening={true}`, click trigger `"Phím tắt"`, assert popover lists `Space`, `1–4 / A–D`, `F`, and does NOT list `Ctrl` or `X`; press `Escape` → popover closes.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicMediaView.shortcuts.test.tsx features/toeic-tests/components/workspace/ToeicShortcutsPopover.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ToeicMediaView.tsx` updates & `ToeicShortcutsPopover.tsx`**

In `ToeicMediaView.tsx`:
- Replace `seekBack` with `seekBy(deltaSeconds: number)` (`Math.max(0, Math.min(audio.duration || Infinity, audio.currentTime + deltaSeconds))`) and `restart()` (`audio.currentTime = 0`, auto-play if paused).
- Replace the `keydown`/`keyup` `Control`/`Shift` effect with a single clean `keydown` handler (ignoring `event.repeat`, `ctrlKey`/`metaKey`/`altKey`, open dialogs, and editable/button targets for `Space` so pressing Space on a focused button still clicks the button normally):
  - `Space` (when target is not `button, a, summary`): `event.preventDefault(); void toggle();`
  - `[`: `event.preventDefault(); seekBy(-5);`
  - `]`: `event.preventDefault(); seekBy(5);`
  - `0`: `event.preventDefault(); restart();`
- Add `↷ 5s` button beside `↶ 3s`, `↶ 5s`, `Nghe lại từ đầu`, and update the inline shortcut hint to `<kbd>Space</kbd> Phát/dừng · <kbd>[</kbd>/<kbd>]</kbd> Tua ±5s · <kbd>0</kbd> Nghe lại · <kbd>{part === 2 ? '1–3' : '1–4'}</kbd> Chọn đáp án`.
- Replace `"Đang tải media…"` with a skeleton preserving audio player height (`min-h-[88px] animate-pulse` with `data-toeic-media-skeleton={kind}` and `sr-only` `"Đang tải media…"`).

In `ToeicShortcutsPopover.tsx`:
- Compact button (`aria-expanded`, `aria-haspopup="dialog"`, `aria-label="Phím tắt"`) with `Keyboard` icon from `lucide-react`.
- Anchored popover (`role="dialog"`, `aria-label="Danh sách phím tắt"`) closing on `Escape` or outside `pointerdown`, showing clean `<kbd>` rows tailored to `mode` and `isListening`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicMediaView.shortcuts.test.tsx features/toeic-tests/components/workspace/ToeicShortcutsPopover.test.tsx`
Expected: PASS (3/3 tests passed).

---

### Task 4: Non-Squishing Notes Slide-over Drawer (`ToeicNotesDrawer`)

**Files:**
- Create: `features/toeic-tests/components/workspace/ToeicNotesDrawer.tsx`
- Create: `features/toeic-tests/components/workspace/ToeicNotesDrawer.test.tsx`

**Interfaces:**
- Consumes: `ToeicNotesPanel` from `../ToeicLearningToolsPanel`
- Produces:
  - `export function ToeicNotesDrawer(props: { open: boolean; testId: string; questionId: string; noteScope: 'question' | 'test'; onNoteScopeChange: (scope: 'question' | 'test') => void; onClose: () => void }): JSX.Element | null`

- [ ] **Step 1: Write the failing unit tests**

Create `features/toeic-tests/components/workspace/ToeicNotesDrawer.test.tsx`:
- Test 1 (`returns null when closed and renders slide-over drawer with WCAG AA active tab when open`): assert `open={false}` renders nothing; `open={true}` renders `aside[aria-label="Sổ tay bài thi"]` with active scope button using `bg-amber-700 text-white`.
- Test 2 (`closes on Escape key and backdrop click`): dispatch `Escape` → `onClose` called; click `[data-toeic-notes-backdrop]` → `onClose` called.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --configLoader native features/toeic-tests/components/workspace/ToeicNotesDrawer.test.tsx`
Expected: FAIL — module `./ToeicNotesDrawer` does not exist.

- [ ] **Step 3: Implement `ToeicNotesDrawer.tsx`**

Create `features/toeic-tests/components/workspace/ToeicNotesDrawer.tsx`:
- Returns `null` when `!open`.
- Listens for `Escape` on `window` while open and calls `onClose()`.
- Renders a translucent backdrop (`fixed inset-0 z-40 bg-slate-950/25`, `data-toeic-notes-backdrop`, `onClick={onClose}`) and right slide-over `<aside className="fixed inset-y-0 right-0 z-50 flex w-[min(380px,100vw)] flex-col border-l border-[#FBCFE8] bg-white shadow-2xl" aria-label="Sổ tay bài thi">`.
- Active scope tab uses `bg-amber-700 text-white` (contrast ~5.0:1); inactive uses `text-amber-950/80 hover:bg-amber-50`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run --configLoader native features/toeic-tests/components/workspace/ToeicNotesDrawer.test.tsx`
Expected: PASS (2/2 tests passed).

---

### Task 5: Wire Phase 2 Components into `ToeicAttemptWorkspace` + Integration Tests & Final Gate

**Files:**
- Modify: `features/toeic-tests/components/ToeicAttemptWorkspace.tsx`
- Create: `features/toeic-tests/components/ToeicAttemptWorkspace.phase2.test.tsx`

**Interfaces:**
- Consumes: `ToeicSplitPaneLayout`, `ToeicShortcutsPopover`, `ToeicNotesDrawer`, upgraded `ToeicQuestionDrawer` (`initialFilter`) and `ToeicSubmitDialog` (`onReviewUnanswered`, `onReviewFlagged`).

- [ ] **Step 1: Write the failing integration tests**

Create `features/toeic-tests/components/ToeicAttemptWorkspace.phase2.test.tsx`:
- Test 1 (`Part 5 renders centered single-column layout without empty left placeholder`): mount Practice Part 5 session, assert `[role="separator"]` is `null` and placeholder `"Nội dung hỗ trợ của câu hỏi"` is NOT rendered.
- Test 2 (`Part 7 renders resizable split pane with separator`): mount Practice Part 7 session, assert `[role="separator"]` exists with `aria-valuenow="55"`.
- Test 3 (`clicking Chưa trả lời in SubmitDialog opens QuestionDrawer pre-filtered to unanswered`): mount Practice session with 2 questions (0 answered), open `Nộp bài`, click `"Chưa trả lời"` button in dialog, assert `ToeicQuestionDrawer` opens with `"Chưa làm"` pill `aria-pressed="true"`.
- Test 4 (`pressing X in Practice mode does not delete annotations`): mount Practice session with 1 existing annotation, dispatch `keydown` `{ key: 'x' }`, assert `deleteToeicAnnotation` is NOT called.
- Test 5 (`opening Notes renders ToeicNotesDrawer overlay without squishing workspace margin`): click `"Ghi chú"` button, assert `aside[aria-label="Sổ tay bài thi"]` is visible and workspace scroll container does NOT have `lg:pr-[390px]`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --configLoader native features/toeic-tests/components/ToeicAttemptWorkspace.phase2.test.tsx`
Expected: FAIL on all 5 tests.

- [ ] **Step 3: Wire Phase 2 components into `ToeicAttemptWorkspace.tsx`**

In `features/toeic-tests/components/ToeicAttemptWorkspace.tsx`:
1. Remove the `if (event.key.toLowerCase() === "x")` destructive annotation wipe from the `keydown` handler.
2. Compute `hasLeftContent = Boolean(currentContent.passage || currentContent.question.imagePath || currentContent.question.audioPath || (!optionListening && exercise) || practiceListening || showLearningContentBesidePassage)`.
3. Replace the hardcoded `lg:grid-cols-2` wrapper with `<ToeicSplitPaneLayout hasLeftContent={hasLeftContent} desktopHeightClass={...} left={...} right={...} />` and remove the empty left placeholder paragraph.
4. Add `paletteFilter` state (`ToeicQuestionDrawerFilter | null`) passed as `initialFilter={paletteFilter}` to `ToeicQuestionDrawer` (reset to `null` on drawer close), and wire `onReviewUnanswered` / `onReviewFlagged` on `ToeicSubmitDialog` to close submit dialog, set `paletteFilter`, and open the drawer.
5. Render `<ToeicShortcutsPopover mode={session.mode} isListening={Boolean(isListening)} />` in the bottom bar (Practice) / header controls (Exam).
6. Replace the inline `<aside>` notes panel and `lg:pr-[390px]` wrapper class with `<ToeicNotesDrawer open={notesPanelOpen} ... />`.
7. Apply Phase 1 deferred minors: `disabled:cursor-not-allowed disabled:opacity-50` on Flag buttons and `aria-disabled:cursor-not-allowed aria-disabled:opacity-60` on `AnswerOptions`.

- [ ] **Step 4: Run Phase 2 tests & full verification gate**

Run:
1. `npx vitest run --configLoader native features/toeic-tests` — Expected: all test suites PASS.
2. `npx eslint features/toeic-tests/components` — Expected: 0 errors.
3. `npx tsc --noEmit --incremental false` — Expected: 0 errors.
4. `node .agents/skills/impeccable/scripts/detect.mjs --json features/toeic-tests/components` — Expected: 0 `gray-on-color` warnings.
5. Dispatch independent `pro` Code Reviewer against **Review Focus**; fix any Critical/Important findings and re-verify before commit.
