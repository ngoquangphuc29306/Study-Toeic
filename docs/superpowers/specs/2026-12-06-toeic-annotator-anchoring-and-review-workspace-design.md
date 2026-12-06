# TOEIC Annotator Anchoring (Hybrid) & 1:1 Review Workspace Design

**Date:** 2026-12-06
**Branch:** `toeic-exam-refactor`
**Status:** Approved by user

---

## 1. Problem Statement
1. **Annotator drift on scroll & split-pane resize:** Previously, a single `ToeicAnnotatorOverlay` was mounted outside `ToeicSplitPaneLayout`. Scrolling either pane left visual annotations (`pen`, `text`, `sticky`, `rectangle`, `arrow`) fixed to the viewport; resizing the split-pane divider caused left-pane strokes to shift into the right pane; expanding/collapsing feedback shifted options underneath static notes.
2. **Post-submission review parity:** `ToeicAttemptReviewPage` stacked all 200 questions in a vertical list and did not load or allow creating/viewing annotations. Users reviewing a completed Exam or Practice attempt could not view prior notes or annotate explanations/mistakes with 1:1 visual fidelity.

---

## 2. Persistence & Scope Decisions
- **Shared per `(user_id, test_id)`:** All annotations remain persisted in `public.toeic_text_annotations` scoped to `(user_id, test_id, question_id | passage_id)` (not `attempt_id`). Notes made during Practice or post-submission Review are automatically available across future Practice sessions and Review sessions on the same test.
- **Exam mode integrity:** During an active `exam` attempt (`ToeicAttemptWorkspace` in `mode === 'exam'`), Annotator remains completely hidden and disabled. Once submitted, `/app/tests/attempts/[attemptId]/review` unlocks full Annotator, Notes, Dictionary, and Vocabulary Basket for **both** `exam` and `practice` attempts.
- **Zero database migrations:** Anchor metadata is stored in the existing `comment` column (up to 500 chars), keeping 100% compatibility with `create_toeic_annotator_annotation` and `get_toeic_annotations` RPCs.

---

## 3. Hybrid Anchoring Architecture (Approach C)

### 3.1 Comment Tag Grammar (`toeicAnnotatorAnchor.ts`)
| Annotation Type | Target | `comment` Format | `documentIndex` |
| :--- | :--- | :--- | :--- |
| `highlight` / `underline` | Question stem | `null` | `null` |
| `highlight` / `underline` | Answer option A–D | `option:A` .. `option:D` | `null` |
| `highlight` / `underline` | Passage document | `null` | `0..N` |
| `pen` / `rectangle` / `arrow` | Left scrollable pane | `surface:left` | `null` |
| `pen` / `rectangle` / `arrow` | Right scrollable pane | `surface:right` | `null` |
| `text` / `sticky` | Specific DOM block | `anchor:q:<questionId>:option:<A-D>` / `anchor:q:<questionId>:stem` / `anchor:left:passage` / `anchor:left:media` | `null` |
| `text` / `sticky` | Free space fallback | `surface:left` or `surface:right` | `null` |
| Legacy visual annotations | Unmigrated (`comment: null`) | Treated as `surface:right` | `null` |

### 3.2 Rendering & Zero-Drift Guarantees
1. **Dual Scrollable Surfaces (`surface:left` & `surface:right`):**
   - `ToeicAnnotatorOverlay` is mounted **inside** each pane's scrollable content wrapper (`<div className="relative space-y-4">`), NOT outside `ToeicSplitPaneLayout`.
   - `pen`, `rectangle`, and `arrow` SVG paths render inside their own pane's wrapper (`absolute inset-0`), so scrolling moves strokes natively with content and resizing the split pane scales each pane independently without cross-pane bleeding.
   - Single-column parts (e.g. Part 5 where `hasLeftContent === false`) use `surface:right` only.
2. **Block-Level Portal Anchoring for `text` & `sticky`:**
   - Key blocks expose `relative` positioning and `data-toeic-anchor-id="..."` (`anchor:q:<id>:option:A`, `anchor:q:<id>:stem`, `anchor:left:passage`, `anchor:left:media`).
   - When placing or drag-dropping a `text` or `sticky` annotation, `ToeicAnnotatorOverlay` checks `document.elementsFromPoint(clientX, clientY)` for the closest `[data-toeic-anchor-id]` inside the current surface, computes normalized `(x, y)` relative to that block's `DOMRect`, and saves `comment = anchorId`.
   - Saved block-anchored `text`/`sticky` annotations render via `createPortal` directly inside their `[data-toeic-anchor-id]` DOM element (`absolute`, `left: x%`, `top: y%`). Because they live inside the block's layout flow, they stay locked to Option A with **0px drift** across scrolling, split-pane resizing, feedback toggles, and switching between Practice and Review.
   - If a block anchor is temporarily not mounted (e.g., collapsed section), the item safely falls back or stays hidden until mounted without throwing.

---

## 4. 1:1 Split-Pane Review Workspace (`ToeicAttemptReviewPage`)
- Uses the exact same `ToeicSplitPaneLayout` (`storageKey="toeic.workspace.splitRatio"`) and identical `data-toeic-anchor-id` / `data-toeic-option-key` attributes as `ToeicAttemptWorkspace`, guaranteeing **1:1 coordinate fidelity** for Level 2 (all tools: Highlight, Underline, Text, Sticky, Pen, Rectangle, Arrow).
- **Navigation & Filtering:**
  - Top bar: Back to Result, Part tabs, Status filter chips (`Tất cả`, `Sai`, `Đúng`, `Bỏ trống`, `Đã gắn cờ`), `"Làm lại câu sai"` button, and Learning Tools (`Annotator`, `Ghi chú`, `Giỏ từ`, `Tra từ`).
  - Bottom bar: Previous/Next group buttons + Question Navigator Drawer with semantic review status colors (Emerald = Correct, Rose = Wrong, Slate = Unanswered, Amber = Flagged).
- **Interactive Review Tools:**
  - Full `ToeicAnnotatorToolbar` + dual `ToeicAnnotatorOverlay` (`left` & `right`) + `ToeicAnnotatedText` highlighting/underlining on stems, options, and passages.
  - `ToeicNotesDrawer` (per-question rich notes) and `ToeicPracticeDictionary` (lookup + vocabulary basket).
