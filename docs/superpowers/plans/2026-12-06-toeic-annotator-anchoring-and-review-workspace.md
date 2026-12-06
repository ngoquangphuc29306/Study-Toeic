# TOEIC Annotator Anchoring (Hybrid) & 1:1 Review Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate annotator drift on scroll, split-pane resize, and feedback toggles via dual scrollable surfaces + block-level anchoring (Approach C), and upgrade `ToeicAttemptReviewPage` to a 1:1 split-pane review workspace with full Annotator (Level 2), Notes, and Dictionary for both Practice and Exam reviews.

**Architecture:** Encode surface (`surface:left` / `surface:right`) and block anchor IDs (`anchor:q:<id>:option:<A-D>`, `anchor:q:<id>:stem`, `anchor:left:passage`, `anchor:left:media`) in the existing `comment` column (zero DB migration). Mount independent `ToeicAnnotatorOverlay` instances inside the scrollable content wrappers of `ToeicSplitPaneLayout`, portal block-anchored `text`/`sticky` notes directly into their `[data-toeic-anchor-id]` elements, and reuse the exact same layout & anchor attributes in `ToeicAttemptReviewPage`.

**Tech Stack:** Next.js 15 App Router, React 19 (`createPortal`), TypeScript, Tailwind CSS, Vitest (`--configLoader native`), Supabase RPCs (`get_toeic_annotations`, `create_toeic_annotator_annotation`, `delete_toeic_annotation`).

**Spec:** [2026-12-06-toeic-annotator-anchoring-and-review-workspace-design.md](file:///D:/Programming/AI/project/Study-Toeic/docs/superpowers/specs/2026-12-06-toeic-annotator-anchoring-and-review-workspace-design.md)

## Global Constraints
- **Zero DB migrations:** `p_document_index` MUST remain `null` whenever `p_question_id` is non-null; `p_comment` max 500 chars.
- **Exam mode integrity:** Active `exam` attempts in `ToeicAttemptWorkspace` MUST NOT load or render Annotator.
- **Verification commands on Windows:** Run Vitest with `--configLoader native` (one process at a time), TypeScript with `npx tsc --noEmit --incremental false`, ESLint on modified files.
- **Backward compatibility:** Legacy visual annotations with `comment === null` MUST render on `surface:right` without breaking.

## Review Focus
1. **Cross-block drag-and-drop:** Dragging a `text` or `sticky` note from Option A to Option C (or from Option A to free space) must update `comment` and normalized `(x, y)` accurately without leaving duplicate annotations or losing text.
2. **Grouped questions (Parts 3, 4, 6, 7):** `anchor:q:<questionId>:option:A` must isolate Question 153 Option A from Question 154 Option A, and left-pane `surface:left` annotations must persist across questions sharing the same passage.
3. **Portal cleanup & unmounted anchors:** Switching questions, filtering review items, or collapsing sections must cleanly unmount portals without React DOM errors.
4. **Selection vs. Overlay interference:** `highlight` and `underline` drag-selection on stems, options, and passages must work in both Practice and Review without triggering answer changes or pen/text clicks.
5. **Empty filter states on Review:** Filtering by `Sai` when the user got 100% correct must show a clean empty state and never crash the active group index.

---

## File Structure
- **Create:** `features/toeic-tests/services/toeicAnnotatorAnchor.ts` — pure anchor/surface tag encoder, parser, surface membership resolver, and DOM hit-tester (`findAnchorTargetAtPoint`).
- **Create:** `features/toeic-tests/services/toeicAnnotatorAnchor.test.ts` — unit tests for anchor parsing, legacy fallback, and coordinate normalization.
- **Modify:** `features/toeic-tests/components/ToeicAnnotatorOverlay.tsx` — add `surfaceId: 'left' | 'right'`, surface filtering, block-anchor detection on create/drag, and `createPortal` rendering into `[data-toeic-anchor-id]`.
- **Modify:** `features/toeic-tests/components/ToeicAnnotatorOverlay.test.tsx` — test dual-surface isolation and block-anchored portal rendering + drag re-anchoring.
- **Modify:** `features/toeic-tests/components/ToeicAttemptWorkspace.tsx` — move `ToeicAnnotatorOverlay` inside `left` & `right` scrollable wrappers of `ToeicSplitPaneLayout`, add `relative` + `data-toeic-anchor-id` on options, stems, passage, and media blocks.
- **Modify:** `features/toeic-tests/components/ToeicAttemptWorkspace.phase3.test.tsx` — verify dual surfaces inside split-pane and block anchor attributes.
- **Modify:** `features/toeic-tests/components/ToeicAttemptReviewPage.tsx` — refactor into 1:1 split-pane workspace with status filters, bottom question navigator, full Annotator (Level 2), Notes Drawer, and Dictionary/Vocabulary Basket.
- **Create:** `features/toeic-tests/components/ToeicAttemptReviewPage.test.tsx` — test split-pane review rendering, status filtering, and Annotator highlight/note creation on both Exam and Practice reviews.

---

### Task 1: Create Anchor Metadata Codec & Hit-Test Helpers
**Files:**
- Create: `features/toeic-tests/services/toeicAnnotatorAnchor.ts`
- Create: `features/toeic-tests/services/toeicAnnotatorAnchor.test.ts`

- [ ] **Step 1: Write failing unit tests in `toeicAnnotatorAnchor.test.ts`** covering:
  - `makeSurfaceComment('left')` → `'surface:left'`, `makeOptionAnchorId('q1', 'A')` → `'anchor:q:q1:option:A'`, `makeStemAnchorId('q1')` → `'anchor:q:q1:stem'`, `makeLeftBlockAnchorId('passage')` → `'anchor:left:passage'`.
  - `parseAnnotationPlacement(comment)`: parses `surface:left`, `surface:right`, `anchor:...`, and maps legacy `null` / non-surface text to `{ surface: 'right', anchorId: null }`.
  - `belongsToSurface(annotation, 'left' | 'right')`: keeps `surface:left` and `anchor:left:*` on `'left'`, keeps `surface:right`, `anchor:q:*`, and legacy `null` on `'right'`.
  - `computeNormalizedBoxInRect(clientX, clientY, rect, width, height)` clamps coordinates safely inside `[0.01, 0.99]` so Supabase `x + width <= 1` and `y + height <= 1` checks always pass.
- [ ] **Step 2: Run tests to confirm failure** (`npx vitest run --configLoader native features/toeic-tests/services/toeicAnnotatorAnchor.test.ts`).
- [ ] **Step 3: Implement `toeicAnnotatorAnchor.ts`** with clean exported types (`ToeicAnnotatorSurfaceId = 'left' | 'right'`), tag builders, parser, `belongsToSurface`, `findAnchorElementAtPoint(surfaceEl, clientX, clientY)`, and `clampBoxGeometry`.
- [ ] **Step 4: Run tests and confirm 100% PASS.**

---

### Task 2: Upgrade `ToeicAnnotatorOverlay.tsx` for Dual Surfaces & Block-Anchored Portals
**Files:**
- Modify: `features/toeic-tests/components/ToeicAnnotatorOverlay.tsx`
- Modify: `features/toeic-tests/components/ToeicAnnotatorOverlay.test.tsx`

- [ ] **Step 1: Add failing tests in `ToeicAnnotatorOverlay.test.tsx`** for:
  - Filtering: `surfaceId="left"` renders only `surface:left` / `anchor:left:*` annotations and ignores `surface:right` / `anchor:q:*` annotations.
  - Block portal anchoring: a `text` annotation with `comment: "anchor:q:q1:option:A"` renders inside `[data-toeic-anchor-id="anchor:q:q1:option:A"]` rather than on the outer surface.
  - Placement: clicking with `tool="text"` over `[data-toeic-anchor-id="anchor:q:q1:option:A"]` saves `comment: "anchor:q:q1:option:A"` with coordinates relative to that block.
- [ ] **Step 2: Run tests to confirm failure.**
- [ ] **Step 3: Implement surface scoping & portal anchoring in `ToeicAnnotatorOverlay.tsx`:**
  - Add `surfaceId?: ToeicAnnotatorSurfaceId` (default `'right'`).
  - Filter `visuals` with `belongsToSurface(annotation, surfaceId)`.
  - Pass `comment: makeSurfaceComment(surfaceId)` when saving `pen`, `rectangle`, `arrow`.
  - For `text` / `sticky`: detect `[data-toeic-anchor-id]` via `findAnchorElementAtPoint` on `pointerdown` (create) and `pointerup` (drag-drop), compute normalized box relative to target block (or surface fallback), and save `comment: anchorId ?? makeSurfaceComment(surfaceId)`.
  - Render saved block-anchored `text`/`sticky` via `createPortal(..., anchorEl)` when `anchorEl` exists inside `surfaceRef.current` (fallback to `surfaceRef.current` if not found).
  - Ensure `z-25` / `pointer-events` work cleanly so anchored notes never block answer clicking when `tool === 'select'` unless hovered/clicked directly on the note itself.
- [ ] **Step 4: Run `ToeicAnnotatorOverlay.test.tsx` and confirm all tests PASS.**

---

### Task 3: Mount Dual Scrollable Surfaces & Block Anchors in `ToeicAttemptWorkspace.tsx`
**Files:**
- Modify: `features/toeic-tests/components/ToeicAttemptWorkspace.tsx`
- Modify: `features/toeic-tests/components/ToeicAttemptWorkspace.phase3.test.tsx`

- [ ] **Step 1: Add failing integration tests in `ToeicAttemptWorkspace.phase3.test.tsx`** asserting:
  - `ToeicAnnotatorOverlay` surfaces are mounted inside the scrollable pane wrappers (`[data-toeic-annotation-surface="left"]` / `[data-toeic-annotation-surface="right"]`), NOT outside `ToeicSplitPaneLayout`.
  - Answer options expose `data-toeic-anchor-id="anchor:q:q101:option:A"` and `relative` class; question stem exposes `data-toeic-anchor-id="anchor:q:q101:stem"`.
- [ ] **Step 2: Run test to confirm failure.**
- [ ] **Step 3: Update `ToeicAttemptWorkspace.tsx`:**
  - Remove the outer `ToeicAnnotatorOverlay` above `ToeicSplitPaneLayout`.
  - Add `<div className="relative space-y-4">` inside `left` with `<ToeicAnnotatorOverlay surfaceId="left" ... />` and `data-toeic-anchor-id="anchor:left:passage"` / `data-toeic-anchor-id="anchor:left:media"` on passage & media wrappers.
  - Add `<div className="relative space-y-4">` inside `right` with `<ToeicAnnotatorOverlay surfaceId="right" ... />` and `relative data-toeic-anchor-id={makeOptionAnchorId(question.question.id, option)}` on each option row and `makeStemAnchorId(...)` on `h2`/`h3` stems.
  - Keep `currentAnnotations` including all annotations for the current group's questions & passage so grouped Part 3/4/6/7 left-pane and multi-question right-pane notes all render seamlessly.
- [ ] **Step 4: Run `ToeicAttemptWorkspace` phase 1/2/3 tests and confirm all PASS.**

---

### Task 4: Upgrade `ToeicAttemptReviewPage.tsx` to 1:1 Split-Pane Review Workspace
**Files:**
- Modify: `features/toeic-tests/components/ToeicAttemptReviewPage.tsx`
- Create: `features/toeic-tests/components/ToeicAttemptReviewPage.test.tsx`

- [ ] **Step 1: Write failing tests in `ToeicAttemptReviewPage.test.tsx`** verifying:
  - Renders `ToeicSplitPaneLayout` (1 active group at a time, NOT all groups stacked).
  - Status filter buttons (`Tất cả`, `Sai`, `Đúng`, `Bỏ trống`, `Đã gắn cờ`) filter groups accurately and show empty state safely when 0 match.
  - Loads `listToeicAnnotations(testId)` for BOTH `exam` and `practice` reviews, renders existing highlights on stems/options and block-anchored text/sticky notes, and allows creating a new highlight on an answer option directly from the Review page.
  - Opens Notes Drawer and Vocabulary Basket cleanly.
- [ ] **Step 2: Run test to confirm failure.**
- [ ] **Step 3: Refactor `ToeicAttemptReviewPage.tsx`:**
  - Use `ToeicSplitPaneLayout` with `storageKey="toeic.workspace.splitRatio"` (identical ratio & layout to `ToeicAttemptWorkspace`).
  - Top bar: Back to Result link, Part tabs, Status filter chips (`all | incorrect | correct | unanswered | flagged`), `"Làm lại câu sai"`, and Learning Tools (`Annotator`, `Ghi chú`, `Giỏ từ`, `Tra từ`).
  - Left & Right scrollable panes: mount `ToeicAnnotatorOverlay` (`surfaceId="left"` & `surfaceId="right"`), `ToeicPassageRenderer` with `annotations`, `ToeicAnnotatedText` on stems & options with identical `data-toeic-anchor-id` & `data-toeic-option-key` attributes, plus `ToeicLearningContentPanel` (explanation, transcript, translation, vocabulary).
  - Bottom bar: Previous/Next group buttons + Question Navigator Drawer with review status badges (Emerald = Correct, Rose = Wrong, Slate = Unanswered, Amber = Flagged).
  - Wire `ToeicAnnotatorToolbar`, `ToeicNotesDrawer`, `ToeicPracticeDictionary`, and `ToeicVocabularySaveDialog`.
- [ ] **Step 4: Run `ToeicAttemptReviewPage.test.tsx` and confirm all tests PASS.**

---

### Task 5: Full Verification & Smoke Check
- [ ] **Step 1:** Run full TOEIC test suite: `npx vitest run --configLoader native features/toeic-tests` (all suites must PASS).
- [ ] **Step 2:** Run `npx eslint` on all created/modified files (0 errors).
- [ ] **Step 3:** Run `npx tsc --noEmit --incremental false` (0 errors).
- [ ] **Step 4:** Verify live dev server (`http://localhost:3000`) renders cleanly with zero runtime console errors.
