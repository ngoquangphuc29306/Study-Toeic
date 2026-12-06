# TOEIC Exam Practice UI/UX Refactor — Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the highest-friction UX bugs and performance bottlenecks in the TOEIC exam/practice workspace: 0ms answer selection in Practice mode, isolated 1Hz countdown timer, per-question flagging in grouped parts, visible Submit & Part tabs in Practice mode, accurate feedback semantics, and WCAG AA contrast fixes across TOEIC components.

**Architecture:** Extract the countdown clock into an isolated `ToeicExamTimer` leaf component under `features/toeic-tests/components/workspace/` so 1-second ticks never re-render the parent workspace. Fix click interception in `ToeicPracticeDictionary` so normal clicks select answers immediately while text selections still trigger dictionary lookup. Update `ToeicAttemptWorkspace`, `ToeicPracticeFeedbackPanel`, and contrast-failing components in place, keeping all existing session/autosave/submission service contracts unchanged.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript 5.9, Tailwind CSS v4, Lucide React, Vitest 4 + jsdom (`features/synonym-practice/components/test-utils/dom`).

**Spec:** Conversation UI/UX Audit Report (Phase 1: Core UX & Performance) — 2026-12-06.

## Global Constraints

- Preserve all existing TOEIC attempt, autosave, media playback, navigation policy, and submission service contracts — presentation & interaction refactor only.
- Do not add new runtime dependencies.
- All Vitest tests (`npm test`) and ESLint (`npm run lint`) must pass with 0 errors.
- `node .agents/skills/impeccable/scripts/detect.mjs --json features/toeic-tests/components` must report **0 `gray-on-color` warnings** after Task 5.
- Every UI copy string stays in natural Vietnamese matching existing terminology (`Nộp bài`, `Đánh dấu câu hỏi`, `Bạn chọn`, `Đáp án đúng`).

## Review Focus

- **Rapid click vs text selection on answer options in Practice mode:** A normal single click on `[data-toeic-answer-text]` must select the option in 0ms; dragging/selecting text inside the option must still open `LookupPopup` and must NOT select the option.
- **Exam timer reaching `00:00`:** `onExpire` must fire exactly once, `canMutate` must become `false`, and `canSubmit` must remain `true` so the user can submit an expired exam.
- **Flagging a non-active question inside a grouped Part (3, 4, 6, 7):** Clicking the Flag button on question #2 of a 3-question group while question #1 is `currentIndex` must toggle `answers[q2].isFlagged` and enqueue autosave for `q2`, never `q1`.
- **Practice mode header/part tabs layout:** `Nộp bài` must be visible and actionable without opening `ToeicQuestionDrawer`; `partNavigation` should render in Practice mode when `selectedParts.length > 1` (and stay hidden when only 1 part is selected to avoid wasted vertical space).
- **Annotator color picker contrast with light colors:** Selecting light yellow (`#FDE68A`) must still show a clearly visible icon/swatch indicator on the white toolbar background.

---

## File Structure

- **Create:** `features/toeic-tests/components/workspace/ToeicExamTimer.tsx` — isolated countdown display + `formatToeicTime` helper.
- **Create:** `features/toeic-tests/components/workspace/ToeicExamTimer.test.tsx` — timer tick, warning state, unlimited mode, single-fire expiry tests.
- **Modify:** `features/toeic-tests/components/ToeicPracticeDictionary.tsx` — remove 450ms single-click delay on answer text.
- **Modify:** `features/toeic-tests/components/ToeicPracticeDictionary.test.tsx` — add 0ms single-click answer selection test alongside existing selection-lookup test.
- **Modify:** `features/toeic-tests/components/ToeicPracticeFeedbackPanel.tsx` — fix `"Bạn chọn"` card color to reflect `feedback.isCorrect`.
- **Create:** `features/toeic-tests/components/ToeicPracticeFeedbackPanel.test.tsx` — verify emerald vs rose styling for correct vs incorrect answers.
- **Modify:** `features/toeic-tests/components/ToeicAttemptWorkspace.tsx` — integrate `ToeicExamTimer`, per-question Flag in grouped questions, visible `Nộp bài` & `partNavigation` in Practice mode, fix `keydown` effect lifecycle & contrast classes.
- **Create:** `features/toeic-tests/components/ToeicAttemptWorkspace.phase1.test.tsx` — integration tests for per-question flagging, Practice Submit/Part tabs visibility, and expiry handling.
- **Modify:** `features/toeic-tests/components/ToeicAnnotatorToolbar.tsx`, `ToeicMediaView.tsx`, `ToeicTestCatalogPage.tsx`, `ToeicTestToolsDialog.tsx`, `ToeicVocabularySaveDialog.tsx`, `WordLessonCard.tsx` — fix invisible color button & all `gray-on-color` contrast warnings.

---

### Task 1: Remove 450ms Answer Click Delay in `ToeicPracticeDictionary`

**Files:**
- Modify: `features/toeic-tests/components/ToeicPracticeDictionary.tsx:124-185`
- Test: `features/toeic-tests/components/ToeicPracticeDictionary.test.tsx`

**Interfaces:**
- Consumes: `window.getSelection()`, `[data-toeic-lookup-content]`, `[data-toeic-answer-text]`
- Produces: Immediate (0ms) click passthrough on answer buttons when no text is selected; unchanged `LookupPopup` behavior when text is selected.

- [ ] **Step 1: Add the failing test for immediate (0ms) answer selection**

Add a second test to `features/toeic-tests/components/ToeicPracticeDictionary.test.tsx`:

```tsx
it('selects an answer option immediately on normal single click without a 450ms delay', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.useFakeTimers();
  const onAnswer = vi.fn();
  const dom = await mount(
    <>
      <div data-toeic-lookup-content>
        <button type="button" onClick={onAnswer}>
          <span data-toeic-answer-text>contract</span>
        </button>
      </div>
      <ToeicPracticeDictionary enabledForSelection testId="test" />
    </>,
  );
  try {
    const span = dom.container.querySelector<HTMLElement>('[data-toeic-answer-text]')!;
    await click(span);
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(lookupToeicTerm).not.toHaveBeenCalled();
  } finally {
    await dom.unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/toeic-tests/components/ToeicPracticeDictionary.test.tsx`
Expected: FAIL — `expected "spy" to be called 1 times, but got 0 times` (blocked by the 450ms `setTimeout`).

- [ ] **Step 3: Remove the 450ms `answerTimer` interception in `ToeicPracticeDictionary.tsx`**

In `features/toeic-tests/components/ToeicPracticeDictionary.tsx` (lines 124–185):
- Delete `answerTimer` variable and its `clearTimeout` calls.
- In the `click` capture handler, keep only the `if (selectedTerm()) { event.preventDefault(); event.stopPropagation(); return; }` guard so dragging/selecting text inside an answer still suppresses answer submission and triggers lookup, while a normal click propagates immediately (0ms).
- Update the `Tra từ` button `title` and confirm dialog copy to emphasize bôi đen (`"Bôi đen chữ trong bài để tra từ"`).

- [ ] **Step 4: Run test to verify both tests pass**

Run: `npx vitest run features/toeic-tests/components/ToeicPracticeDictionary.test.tsx`
Expected: PASS (2/2 tests passed).

- [ ] **Step 5: Commit**

```bash
git add features/toeic-tests/components/ToeicPracticeDictionary.tsx features/toeic-tests/components/ToeicPracticeDictionary.test.tsx
git commit -m "fix(toeic): remove 450ms click delay on practice answer options"
```

---

### Task 2: Fix `"Bạn chọn"` Semantic Color in `ToeicPracticeFeedbackPanel`

**Files:**
- Modify: `features/toeic-tests/components/ToeicPracticeFeedbackPanel.tsx:98-111`
- Create: `features/toeic-tests/components/ToeicPracticeFeedbackPanel.test.tsx`

**Interfaces:**
- Consumes: `ToeicPracticeFeedback` (`isCorrect`, `selectedAnswer`, `correctAnswer`)
- Produces: `ToeicPracticeFeedbackPanel` rendering emerald styling on `"Bạn chọn"` when `feedback.isCorrect` is `true`, and rose styling when `false`.

- [ ] **Step 1: Write the failing unit tests**

Create `features/toeic-tests/components/ToeicPracticeFeedbackPanel.test.tsx` (`// @vitest-environment jsdom`) using `mount` from `../../synonym-practice/components/test-utils/dom`:
- Test 1 (`uses emerald styling for selected answer when feedback is correct`): mount with `isCorrect: true`, `selectedAnswer: 'B'`, `correctAnswer: 'B'`. Find the `<dt>` with text `"Bạn chọn"`, assert its parent container `className` contains `emerald` and does NOT contain `rose`.
- Test 2 (`uses rose styling for selected answer when feedback is incorrect`): mount with `isCorrect: false`, `selectedAnswer: 'A'`, `correctAnswer: 'B'`. Assert the `"Bạn chọn"` container `className` contains `rose` and does NOT contain `emerald`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/toeic-tests/components/ToeicPracticeFeedbackPanel.test.tsx`
Expected: FAIL on Test 1 — `"Bạn chọn"` container has `bg-rose-50` instead of `emerald`.

- [ ] **Step 3: Update `"Bạn chọn"` card styling in `ToeicPracticeFeedbackPanel.tsx`**

In `features/toeic-tests/components/ToeicPracticeFeedbackPanel.tsx:98-111`:
- Compute container, `<dt>`, and `<dd>` classes from `feedback.isCorrect`:
  - `true`: `border-emerald-200 bg-emerald-50`, dt `text-emerald-800/80`, dd `text-emerald-800`
  - `false`: `border-rose-200 bg-rose-50`, dt `text-rose-800/80`, dd `text-rose-800`
- Keep `"Đáp án đúng"` in `emerald` with `text-emerald-800` for WCAG AA contrast.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/toeic-tests/components/ToeicPracticeFeedbackPanel.test.tsx`
Expected: PASS (2/2 tests passed).

- [ ] **Step 5: Commit**

```bash
git add features/toeic-tests/components/ToeicPracticeFeedbackPanel.tsx features/toeic-tests/components/ToeicPracticeFeedbackPanel.test.tsx
git commit -m "fix(toeic): show emerald tone for user's selected answer when correct"
```

---

### Task 3: Extract Isolated `ToeicExamTimer` Component

**Files:**
- Create: `features/toeic-tests/components/workspace/ToeicExamTimer.tsx`
- Create: `features/toeic-tests/components/workspace/ToeicExamTimer.test.tsx`

**Interfaces:**
- Consumes: `getRemainingToeicSeconds` from `../../timer`, `ToeicAttemptSession` from `../../attemptContracts`
- Produces:
  - `export function formatToeicTime(seconds: number | null): string`
  - `export function ToeicExamTimer(props: { session: Pick<ToeicAttemptSession, 'deadlineAt' | 'remainingSeconds' | 'status'>; serverOffset: number; mode: ToeicTestMode; onExpire?: () => void }): JSX.Element`

- [ ] **Step 1: Write the failing unit tests**

Create `features/toeic-tests/components/workspace/ToeicExamTimer.test.tsx` (`// @vitest-environment jsdom`) with fake timers:
- Test 1 (`renders Không giới hạn when deadlineAt is null`): assert text is `"Không giới hạn"` and `aria-label` is `"Không giới hạn thời gian"`.
- Test 2 (`ticks down every second with tabular-nums and shows warning style below 300s`): mount with `deadlineAt` 301s in the future, assert `"05:01"` and `tabular-nums` class; advance timers by 2000ms, assert `"04:59"` and warning class `text-[#E11D48]`.
- Test 3 (`fires onExpire exactly once when countdown hits 0`): mount with `deadlineAt` 2s in the future, advance timers by 5000ms, assert displayed `"00:00"` and `onExpire` called **exactly 1 time**.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/toeic-tests/components/workspace/ToeicExamTimer.test.tsx`
Expected: FAIL — module `ToeicExamTimer` does not exist.

- [ ] **Step 3: Implement `ToeicExamTimer.tsx`**

Create `features/toeic-tests/components/workspace/ToeicExamTimer.tsx`:
- Export `formatToeicTime(seconds: number | null): string` (`null` → `"Không giới hạn"`, otherwise `MM:SS` zero-padded).
- Manage `remaining` state locally via `window.setInterval(..., 1000)` only when `session.deadlineAt && session.status === 'in_progress'`.
- Track `expiredNotifiedRef = useRef(false)` (reset when `session.deadlineAt` changes) and call `onExpire?.()` once when `nextRemaining === 0`.
- Render `<div className="... tabular-nums ..." aria-label={...}>` with warning styling when `remaining !== null && remaining < 300`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/toeic-tests/components/workspace/ToeicExamTimer.test.tsx`
Expected: PASS (3/3 tests passed).

- [ ] **Step 5: Commit**

```bash
git add features/toeic-tests/components/workspace/ToeicExamTimer.tsx features/toeic-tests/components/workspace/ToeicExamTimer.test.tsx
git commit -m "refactor(toeic): isolate 1Hz countdown into ToeicExamTimer component"
```

---

### Task 4: Upgrade `ToeicAttemptWorkspace` (Isolated Timer, Per-Question Flag, Practice Submit & Part Tabs, Stable Keydown)

**Files:**
- Modify: `features/toeic-tests/components/ToeicAttemptWorkspace.tsx`
- Create: `features/toeic-tests/components/ToeicAttemptWorkspace.phase1.test.tsx`

**Interfaces:**
- Consumes: `ToeicExamTimer`, `formatToeicTime` from `./workspace/ToeicExamTimer`
- Produces:
  - No 1Hz parent re-renders in `ToeicAttemptWorkspace` (replaces `remaining` state with `isExpired: boolean` flipped once via `handleTimerExpire`).
  - `toggleFlagForQuestion(questionId: string)` wired to each `<article>` in `groupedContents` (and single-question view uses the same helper).
  - Visible `Nộp bài` button in Practice mode header + `partNavigation` visible in Practice mode whenever `session.selectedParts.length > 1`.
  - Ref-backed `keydown` listener (`useEffect(..., [])`) so listeners aren't torn down and re-added on every render.

- [ ] **Step 1: Write the failing integration tests**

Create `features/toeic-tests/components/ToeicAttemptWorkspace.phase1.test.tsx` (`// @vitest-environment jsdom`), mocking `next/navigation`, `toeicAttemptService`, `toeicTestReadService`, `toeicToolService`, and `toeicMediaClient`:
- Test 1 (`renders per-question Flag buttons for grouped Part 3/7 questions and flags only the clicked question`): mount a Practice session with 2 questions sharing `passageId: 'p1'` (Part 7, questions 147 & 148). Assert 2 Flag buttons exist (labeled `"Đánh dấu câu 147"` and `"Đánh dấu câu 148"`). Click `"Đánh dấu câu 148"`. Assert `aria-pressed="true"` on câu 148's button and `aria-pressed="false"` on câu 147's button.
- Test 2 (`shows visible Nộp bài button and Part tabs in Practice mode without opening the drawer`): mount a Practice session with `selectedParts: [5, 7]`. Assert `button(container, 'Nộp bài')` is visible in the main workspace (not hidden in a closed dialog) and `Part 5` / `Part 7` buttons are rendered in `aria-label="Điều hướng Part"`.
- Test 3 (`hides Part tabs in Practice mode when only 1 part is selected`): mount a Practice session with `selectedParts: [5]`. Assert `container.querySelector('[aria-label="Điều hướng Part"]')` is `null`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/toeic-tests/components/ToeicAttemptWorkspace.phase1.test.tsx`
Expected: FAIL — missing per-question flag buttons and missing Practice `Nộp bài` / `Part` tabs.

- [ ] **Step 3: Refactor `ToeicAttemptWorkspace.tsx`**

Apply targeted changes in `features/toeic-tests/components/ToeicAttemptWorkspace.tsx`:
1. Remove local `formatTime` and `remaining` state + 1-second `setInterval` effect (lines 92–97, 261, 548–569). Replace with `const [isExpired, setIsExpired] = useState(false)` initialized from `nextSession.remainingSeconds === 0`.
2. Add `handleTimerExpire = useCallback(...)` that sets `isExpired(true)` and triggers the single `getToeicAttemptSession(attemptId)` refresh (guarded by `expiryChecked.current`).
3. Update `canMutate` and `canSubmit` to use `!isExpired` / `isExpired` instead of `remaining > 0` / `remaining === 0`.
4. Render `<ToeicExamTimer session={session} serverOffset={serverOffset} mode={session.mode} onExpire={handleTimerExpire} />` in the Exam header, and compute `remainingLabel` for `<ToeicSubmitDialog>` via `formatToeicTime(getRemainingToeicSeconds(session, Date.now(), serverOffset))` when `submitOpen` is `true`.
5. Add `toggleFlagForQuestion(questionId: string)` and use it in both `toggleFlag()` (for keyboard `F`) and in every `<article>` inside `groupedContents.map(...)` with `aria-label={isFlagged ? "Bỏ đánh dấu câu ${num}" : "Đánh dấu câu ${num}"}`. When `groupedContents.length > 1`, hide the redundant top-level single Flag row so each card owns its own Flag control.
6. In Practice mode header, render a visible `Nộp bài` button (`onClick={openSubmit}`, `disabled={!canSubmit || submitBusy}`) beside `ToeicLearningToolsPanel` (keeping the header clean and accessible on desktop & mobile).
7. Render `partNavigation` when `session.mode === "exam" || session.selectedParts.length > 1`.
8. Store the `onKeyDown` handler in a ref updated each render, and attach `window.addEventListener("keydown", ...)` once in `useEffect(..., [])`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run features/toeic-tests/components/ToeicAttemptWorkspace.phase1.test.tsx`
Expected: PASS (3/3 tests passed).

- [ ] **Step 5: Commit**

```bash
git add features/toeic-tests/components/ToeicAttemptWorkspace.tsx features/toeic-tests/components/ToeicAttemptWorkspace.phase1.test.tsx
git commit -m "refactor(toeic): isolate timer, add per-question flags and Practice submit/part tabs"
```

---

### Task 5: Fix Annotator Color Picker & All `gray-on-color` Contrast Warnings

**Files:**
- Modify: `features/toeic-tests/components/ToeicAnnotatorToolbar.tsx:74,86-87`
- Modify: `features/toeic-tests/components/ToeicAttemptWorkspace.tsx:1079,1395,1619,1628`
- Modify: `features/toeic-tests/components/ToeicMediaView.tsx:227`
- Modify: `features/toeic-tests/components/ToeicTestCatalogPage.tsx:45,54,119,125,159`
- Modify: `features/toeic-tests/components/ToeicTestToolsDialog.tsx:81`
- Modify: `features/toeic-tests/components/ToeicVocabularySaveDialog.tsx:93`
- Modify: `features/toeic-tests/components/WordLessonCard.tsx:34,39`

**Interfaces:**
- Consumes: `node .agents/skills/impeccable/scripts/detect.mjs --json features/toeic-tests/components`
- Produces: Zero `gray-on-color` warnings from `detect.mjs`, and a clearly visible color-swatch indicator in `ToeicAnnotatorToolbar`.

- [ ] **Step 1: Verify baseline detector output**

Run: `node .agents/skills/impeccable/scripts/detect.mjs --json features/toeic-tests/components`
Expected: Non-zero exit with `gray-on-color` warnings listed across the 7 files above.

- [ ] **Step 2: Fix `ToeicAnnotatorToolbar.tsx` dark-theme leftovers & contrast**

In `features/toeic-tests/components/ToeicAnnotatorToolbar.tsx`:
- Line 86 (color picker `<label>`): replace `text-yellow-300 hover:bg-white/10` with `text-[#493B42] hover:bg-pink-50 relative` and add a visible color swatch dot (`style={{ backgroundColor: color }}`, `border border-slate-300`) so light yellow `#FDE68A` is clearly legible on white.
- Line 87 (divider): replace `bg-white/10` with `bg-pink-100`.
- Line 74: replace `text-slate-500 hover:bg-pink-50 hover:text-pink-600` with `text-pink-700/80 hover:bg-pink-50 hover:text-pink-800` (and same for line 75).

- [ ] **Step 3: Fix remaining `gray-on-color` contrast pairs across the 6 other components**

Replace gray text classes sitting on colored backgrounds (or paired with colored hover backgrounds flagged by `detect.mjs`) with high-contrast dark tones of the matching hue (`text-pink-900/80`, `text-amber-900`, `text-emerald-900`, `text-slate-800` on white):
- `ToeicAttemptWorkspace.tsx` lines 1079, 1395, 1619, 1628
- `ToeicMediaView.tsx` line 227
- `ToeicTestCatalogPage.tsx` lines 45, 54, 119, 125, 159
- `ToeicTestToolsDialog.tsx` line 81
- `ToeicVocabularySaveDialog.tsx` line 93
- `WordLessonCard.tsx` lines 34, 39

- [ ] **Step 4: Re-run detector & verify 0 `gray-on-color` warnings**

Run: `node .agents/skills/impeccable/scripts/detect.mjs --json features/toeic-tests/components`
Expected: 0 occurrences of `"antipattern": "gray-on-color"`.

- [ ] **Step 5: Run full test suite & lint verification**

Run: `npm test && npm run lint`
Expected: All Vitest suites PASS, ESLint exits 0.

- [ ] **Step 6: Commit**

```bash
git add features/toeic-tests/components/
git commit -m "fix(toeic): resolve annotator color contrast and gray-on-color accessibility warnings"
```

---

## Final Phase 1 Verification Gate

- [ ] Run `npm test` — all unit & component tests pass.
- [ ] Run `npm run lint` — 0 lint errors.
- [ ] Run `node .agents/skills/impeccable/scripts/detect.mjs --json features/toeic-tests/components` — 0 `gray-on-color` findings.
- [ ] Code review against every item in **Review Focus** above before moving to Phase 2.
