"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useStudyTime } from "@/features/gamification/hooks/useStudyTime";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Flag,
  LayoutGrid,
  LoaderCircle,
  RefreshCcw,
  X,
  XCircle,
} from "lucide-react";
import type {
  ToeicAttemptReview,
  ToeicReviewQuestion,
} from "../submissionContracts";
import type { ToeicOptionKey, ToeicTestPart } from "../types";
import type {
  ToeicAttemptReviewLearningContent,
  ToeicLearningVocabularyContent,
  ToeicLearningVocabularyItem,
} from "../learningContracts";
import type {
  ToeicTestPartPayload,
  ToeicTestTakingQuestion,
} from "../readContracts";
import type {
  ToeicAnnotationTool,
  ToeicTextAnnotation,
} from "../toolContracts";
import { getToeicAttemptReview } from "../services/toeicSubmissionService";
import { getToeicAttemptReviewContent } from "../services/toeicLearningService";
import { getPublishedToeicTestPart } from "../services/toeicTestReadService";
import { createBrowserToeicMediaClient } from "../services/toeicMediaClient";
import {
  createToeicAnnotatorAnnotation,
  deleteToeicAnnotation,
  listToeicAnnotations,
} from "../services/toeicToolService";
import {
  buildSelectionDraft,
  type ToeicTextSelectionDraft,
} from "../services/toeicAnnotationAnchoring";
import {
  makeLeftBlockAnchorId,
  makeOptionAnchorId,
  makeStemAnchorId,
} from "../services/toeicAnnotatorAnchor";
import { ToeicAnnotatedText } from "./ToeicAnnotatedText";
import { ToeicAnnotatorOverlay } from "./ToeicAnnotatorOverlay";
import { ToeicLearningContentPanel } from "./ToeicLearningContentPanel";
import { ToeicLearningToolsPanel } from "./ToeicLearningToolsPanel";
import { ToeicMediaView } from "./ToeicMediaView";
import { ToeicPassageRenderer } from "./ToeicPassageRenderer";
import { ToeicPracticeDictionary } from "./ToeicPracticeDictionary";
import { ToeicVocabularySaveDialog } from "./ToeicVocabularySaveDialog";
import { ToeicWrongQuestionRetryButton } from "./ToeicWrongQuestionRetryButton";
import { ToeicNotesDrawer } from "./workspace/ToeicNotesDrawer";
import { ToeicSplitPaneLayout } from "./workspace/ToeicSplitPaneLayout";

const GROUPED_PASSAGE_PARTS = new Set<ToeicTestPart>([3, 4, 6, 7]);
const OPTION_KEYS: ReadonlyArray<ToeicOptionKey> = ["A", "B", "C", "D"];

type ReviewStatusFilter = "all" | "incorrect" | "correct" | "unanswered" | "flagged";

type ReviewGroup = {
  id: string;
  part: ToeicTestPart;
  passageId: string | null;
  items: ReadonlyArray<ToeicReviewQuestion>;
};

function matchesStatusFilter(
  item: ToeicReviewQuestion,
  filter: ReviewStatusFilter,
): boolean {
  if (filter === "all") return true;
  if (filter === "unanswered") return item.selectedAnswer === null;
  if (filter === "correct") return item.isCorrect === true;
  if (filter === "incorrect") return item.selectedAnswer !== null && item.isCorrect !== true;
  return item.isFlagged;
}

function buildReviewGroups(
  items: ReadonlyArray<ToeicReviewQuestion>,
): ReadonlyArray<ReviewGroup> {
  const groups = new Map<string, ToeicReviewQuestion[]>();
  for (const item of items) {
    const grouped = GROUPED_PASSAGE_PARTS.has(item.part) && item.passageId;
    const id = grouped
      ? `${item.part}:${item.passageId}`
      : `question:${item.questionId}`;
    const current = groups.get(id) ?? [];
    current.push(item);
    groups.set(id, current);
  }
  return [...groups.entries()].map(([id, groupItems]) => ({
    id,
    part: groupItems[0].part,
    passageId: groupItems[0].passageId,
    items: groupItems,
  }));
}

function mergeGroupVocabulary(
  items: ReadonlyArray<ToeicReviewQuestion>,
  learningByQuestion: ReadonlyMap<
    string,
    ToeicAttemptReviewLearningContent["questions"][number]
  >,
): ToeicLearningVocabularyContent | null {
  const vocabularyItems = new Map<string, ToeicLearningVocabularyItem>();
  const rawEntries = new Set<string>();
  for (const item of items) {
    const vocabulary = learningByQuestion.get(item.questionId)?.vocabulary;
    if (!vocabulary) continue;
    for (const vocabularyItem of vocabulary.items) {
      const key = `${vocabularyItem.word.trim().toLocaleLowerCase("en-US")}|${vocabularyItem.partOfSpeech ?? ""}`;
      if (!vocabularyItems.has(key)) vocabularyItems.set(key, vocabularyItem);
    }
    if (vocabulary.raw?.trim()) rawEntries.add(vocabulary.raw.trim());
  }
  if (vocabularyItems.size === 0 && rawEntries.size === 0) return null;
  return {
    items: [...vocabularyItems.values()],
    raw: rawEntries.size > 0 ? [...rawEntries].join("\n") : null,
  };
}

function ReviewAnswerOptions({
  question,
  content,
  annotations,
  annotatingText,
}: {
  question: ToeicReviewQuestion;
  content: ToeicTestTakingQuestion | undefined;
  annotations: ReadonlyArray<ToeicTextAnnotation>;
  annotatingText: boolean;
}) {
  if (!content) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        Không tải được nội dung lựa chọn của câu này.
      </p>
    );
  }

  return (
    <div
      className="grid gap-3"
      role="group"
      aria-label={`Đáp án câu ${question.questionNumber}`}
    >
      {OPTION_KEYS.filter(
        (option) => (question.part !== 2 || option !== "D") && Boolean(content.options[option]),
      ).map((option) => {
        const isCorrect = option === question.correctAnswer;
        const isWrongSelection = option === question.selectedAnswer && !isCorrect;
        const className = isCorrect
          ? "border-emerald-500 bg-emerald-50 text-emerald-800"
          : isWrongSelection
            ? "border-rose-400 bg-rose-50 text-rose-800"
            : "border-[#FCE7F3] bg-white text-[#493B42]";
        const optionText = content.options[option] || `(${option})`;
        const optionAnnotations = annotations.filter(
          (annotation) =>
            annotation.questionId === question.questionId &&
            annotation.comment === `option:${option}`,
        );
        return (
          <div
            key={option}
            data-toeic-anchor-id={makeOptionAnchorId(question.questionId, option)}
            className={`relative flex min-h-12 items-center gap-2 rounded-xl border px-4 text-left ${
              annotatingText ? "select-text cursor-text" : ""
            } ${className}`}
            aria-label={`${option}${isCorrect ? ", đáp án đúng" : isWrongSelection ? ", đáp án đã chọn nhưng sai" : ""}`}
          >
            <span
              aria-hidden="true"
              className={`grid size-4 shrink-0 place-items-center rounded-full border border-current text-xs ${
                !isCorrect && !isWrongSelection ? "text-slate-400" : ""
              }`}
            >
              {isCorrect ? "✓" : isWrongSelection ? "×" : ""}
            </span>
            <span className="shrink-0 font-bold">({option})</span>
            <span
              data-toeic-answer-text
              data-toeic-text-target="question"
              data-toeic-text-target-id={question.questionId}
              data-toeic-option-key={option}
              className="select-text text-sm font-semibold"
            >
              <ToeicAnnotatedText text={optionText} annotations={optionAnnotations} />
            </span>
            {isCorrect && (
              <CheckCircle2
                className="ml-auto h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
            )}
            {isWrongSelection && (
              <XCircle
                className="ml-auto h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ToeicAttemptReviewPage({ attemptId }: { attemptId: string }) {
  const mediaClient = useMemo(() => createBrowserToeicMediaClient(), []);
  const [review, setReview] = useState<ToeicAttemptReview | null>(null);
  useStudyTime('toeic', review ? attemptId : null, 'reading', undefined, true);
  const [learningContent, setLearningContent] =
    useState<ToeicAttemptReviewLearningContent | null>(null);
  const [partPayloads, setPartPayloads] = useState<
    ReadonlyArray<ToeicTestPartPayload>
  >([]);
  const [part, setPart] = useState<ToeicTestPart | "all">("all");
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>("all");
  const [groupIndex, setGroupIndex] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [error, setError] = useState<Error | null>(null);
  const [learningError, setLearningError] = useState<Error | null>(null);
  const [partError, setPartError] = useState<Error | null>(null);
  const [learningLoading, setLearningLoading] = useState(true);
  const [partLoading, setPartLoading] = useState(true);
  const [loading, setLoading] = useState(true);

  const [annotations, setAnnotations] = useState<ReadonlyArray<ToeicTextAnnotation>>([]);
  const [annotationMode, setAnnotationMode] = useState<ToeicAnnotationTool>("select");
  const [annotationColor, setAnnotationColor] = useState("#FDE68A");
  const [annotationStrokeWidth, setAnnotationStrokeWidth] = useState(2);
  const [annotationsVisible, setAnnotationsVisible] = useState(true);
  const [annotationError, setAnnotationError] = useState<string | null>(null);
  const [selection, setSelection] = useState<ToeicTextSelectionDraft | null>(null);
  const [undoStack, setUndoStack] = useState<ReadonlyArray<ToeicTextAnnotation>>([]);
  const [redoStack, setRedoStack] = useState<ReadonlyArray<ToeicTextAnnotation>>([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [noteScope, setNoteScope] = useState<"question" | "test">("question");
  const [vocabularyToSave, setVocabularyToSave] =
    useState<ToeicLearningVocabularyItem | null>(null);

  const loadLearning = useCallback(() => {
    setLearningLoading(true);
    setLearningError(null);
    void getToeicAttemptReviewContent(attemptId)
      .then(setLearningContent)
      .catch((cause) =>
        setLearningError(
          cause instanceof Error
            ? cause
            : new Error("Không thể tải nội dung học thêm"),
        ),
      )
      .finally(() => setLearningLoading(false));
  }, [attemptId]);

  const loadPartContent = useCallback(
    (testId: string, uniqueParts: ReadonlyArray<ToeicTestPart>) => {
      setPartLoading(true);
      setPartError(null);
      void Promise.all(
        uniqueParts.map((candidate) => getPublishedToeicTestPart(testId, candidate)),
      )
        .then(setPartPayloads)
        .catch((cause) =>
          setPartError(
            cause instanceof Error
              ? cause
              : new Error("Không thể tải nội dung bài thi"),
          ),
        )
        .finally(() => setPartLoading(false));
    },
    [],
  );

  useEffect(() => {
    let active = true;
    void getToeicAttemptReview(attemptId)
      .then((value) => {
        if (active) setReview(value);
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause
              : new Error("Không thể tải phần xem lại"),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId]);

  useEffect(() => {
    const timer = window.setTimeout(loadLearning, 0);
    return () => window.clearTimeout(timer);
  }, [loadLearning]);

  useEffect(() => {
    if (!review) return;
    const uniqueParts = [...new Set(review.items.map((item) => item.part))].sort(
      (a, b) => a - b,
    );
    const timer = window.setTimeout(
      () => loadPartContent(review.testId, uniqueParts),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [loadPartContent, review]);

  useEffect(() => {
    if (!review) return;
    let active = true;
    void listToeicAnnotations(review.testId)
      .then((list) => {
        if (active) setAnnotations(list);
      })
      .catch(() => {
        if (active) setAnnotations([]);
      });
    return () => {
      active = false;
    };
  }, [review]);

  const availableParts = useMemo(
    () =>
      review
        ? [...new Set(review.items.map((item) => item.part))].sort((a, b) => a - b)
        : [],
    [review],
  );

  const counts = useMemo(() => {
    const all = review?.items ?? [];
    return {
      all: all.length,
      incorrect: all.filter((i) => i.selectedAnswer !== null && i.isCorrect !== true).length,
      correct: all.filter((i) => i.isCorrect === true).length,
      unanswered: all.filter((i) => i.selectedAnswer === null).length,
      flagged: all.filter((i) => i.isFlagged).length,
    };
  }, [review]);

  const filteredItems = useMemo(
    () =>
      review
        ? review.items.filter(
            (item) =>
              (part === "all" || item.part === part) &&
              matchesStatusFilter(item, statusFilter),
          )
        : [],
    [part, review, statusFilter],
  );

  const groups = useMemo(() => buildReviewGroups(filteredItems), [filteredItems]);
  const safeGroupIndex = groups.length > 0 ? Math.min(groupIndex, groups.length - 1) : 0;
  const activeGroup = groups[safeGroupIndex] ?? null;
  const activePrimaryItem = activeGroup?.items[0] ?? null;

  const questionById = useMemo(
    () =>
      new Map(
        partPayloads.flatMap((payload) =>
          payload.questions.map((question) => [question.id, question] as const),
        ),
      ),
    [partPayloads],
  );
  const passageById = useMemo(
    () =>
      new Map(
        partPayloads.flatMap((payload) =>
          payload.passages.map((passage) => [passage.id, passage] as const),
        ),
      ),
    [partPayloads],
  );
  const learningByQuestion = useMemo(
    () =>
      new Map(
        (learningContent?.questions ?? []).map((item) => [item.questionId, item]),
      ),
    [learningContent],
  );
  const learningByPassage = useMemo(
    () =>
      new Map(
        (learningContent?.passages ?? []).map((item) => [item.passageId, item]),
      ),
    [learningContent],
  );

  const testName = partPayloads[0]?.test.name ?? "Xem lại đáp án";

  const handleAnnotationCreated = useCallback((annotation: ToeicTextAnnotation) => {
    setAnnotationError(null);
    setAnnotations((current) => [
      ...current.filter((item) => item.id !== annotation.id),
      annotation,
    ]);
    setUndoStack((current) => [...current, annotation]);
    setRedoStack([]);
  }, []);

  const handleAnnotationDeleted = useCallback((id: string) => {
    setAnnotations((current) => current.filter((item) => item.id !== id));
    setUndoStack((current) => current.filter((item) => item.id !== id));
  }, []);

  const undoAnnotation = useCallback(async () => {
    const item = undoStack.at(-1);
    if (!item) return;
    try {
      await deleteToeicAnnotation(item.id);
      setAnnotations((current) => current.filter((a) => a.id !== item.id));
      setUndoStack((current) => current.slice(0, -1));
      setRedoStack((current) => [...current, item]);
    } catch (cause) {
      setAnnotationError(cause instanceof Error ? cause.message : "Không thể hoàn tác.");
    }
  }, [undoStack]);

  const redoAnnotation = useCallback(async () => {
    const item = redoStack.at(-1);
    if (!item) return;
    try {
      const restored = await createToeicAnnotatorAnnotation({
        testId: item.testId,
        questionId: item.questionId,
        passageId: item.passageId,
        documentIndex: item.documentIndex,
        startOffset: item.startOffset,
        endOffset: item.endOffset,
        quote: item.quote,
        annotationType: item.annotationType,
        color: item.color,
        strokeWidth: item.strokeWidth,
        geometry: item.geometry,
        textContent: item.textContent,
        comment: item.comment,
      });
      setAnnotations((current) => [...current, restored]);
      setRedoStack((current) => current.slice(0, -1));
      setUndoStack((current) => [...current, restored]);
    } catch (cause) {
      setAnnotationError(cause instanceof Error ? cause.message : "Không thể làm lại.");
    }
  }, [redoStack]);

  const deleteCurrentGroupAnnotations = useCallback(async () => {
    if (!activeGroup) return;
    const qIds = new Set(activeGroup.items.map((item) => item.questionId));
    const targets = annotations.filter(
      (item) =>
        (item.questionId !== null && qIds.has(item.questionId)) ||
        (activeGroup.passageId !== null && item.passageId === activeGroup.passageId),
    );
    await Promise.all(targets.map((item) => deleteToeicAnnotation(item.id)));
    const deletedIds = new Set(targets.map((item) => item.id));
    setAnnotations((current) => current.filter((item) => !deletedIds.has(item.id)));
    setUndoStack((current) => current.filter((item) => !deletedIds.has(item.id)));
  }, [activeGroup, annotations]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#FFF9FA] p-6">
        <div className="mx-auto max-w-6xl animate-pulse space-y-4">
          <div className="h-14 rounded-2xl bg-white" />
          <div className="h-[70vh] rounded-3xl bg-white" />
        </div>
      </main>
    );
  }
  if (error || !review) {
    return (
      <main className="min-h-screen bg-[#FFF9FA] p-6">
        <div
          className="mx-auto max-w-xl rounded-3xl border border-[#FBCFE8] bg-white p-8 text-center"
          role="alert"
        >
          <h1 className="text-xl font-extrabold text-[#493B42]">
            Không thể tải phần xem lại
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {error?.message || "Review chưa sẵn sàng."}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F472B6] px-4 font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
          >
            <RefreshCcw className="h-4 w-4" aria-hidden="true" /> Thử lại
          </button>
        </div>
      </main>
    );
  }

  const activePassage = activeGroup?.passageId
    ? passageById.get(activeGroup.passageId)
    : undefined;
  const activePassageLearning = activeGroup?.passageId
    ? learningByPassage.get(activeGroup.passageId)
    : undefined;
  const firstContent = activePrimaryItem
    ? questionById.get(activePrimaryItem.questionId)
    : undefined;
  const groupQuestionIds = activeGroup
    ? activeGroup.items.map((item) => item.questionId)
    : [];
  const groupVocabulary = activeGroup
    ? mergeGroupVocabulary(activeGroup.items, learningByQuestion)
    : null;
  const activeAnnotations = annotationsVisible ? annotations : [];
  const hasLeftContent = Boolean(
    activePassage ||
      firstContent?.imagePath ||
      firstContent?.audioPath ||
      activePassageLearning,
  );
  const annotatingText =
    annotationMode === "highlight" || annotationMode === "underline";

  const statusFilters: ReadonlyArray<{
    id: ReviewStatusFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "Tất cả", count: counts.all },
    { id: "incorrect", label: "Sai", count: counts.incorrect },
    { id: "correct", label: "Đúng", count: counts.correct },
    { id: "unanswered", label: "Bỏ trống", count: counts.unanswered },
    { id: "flagged", label: "Đã gắn cờ", count: counts.flagged },
  ];

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-[#FFF9FA] text-[#493B42]">
      {/* Top sticky header matching Practice workspace */}
      <header className="sticky top-0 z-30 border-b border-pink-100 bg-white/95 backdrop-blur-md">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href={`/app/tests/attempts/${attemptId}/result`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-bold text-[#9D174D] hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Kết quả
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-black text-[#493B42] sm:text-base">
                  {testName}
                </h1>
                <span className="hidden rounded-full bg-pink-50 px-2.5 py-0.5 text-[11px] font-extrabold text-pink-700 ring-1 ring-pink-200 sm:inline-flex">
                  Xem lại đáp án
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activePrimaryItem && (
              <ToeicLearningToolsPanel
                testId={review.testId}
                questionId={activePrimaryItem.questionId}
                listening={false}
                exercise={null}
                onExercise={() => {}}
                notesOpen={notesOpen}
                annotations={annotations}
                selection={selection}
                onAnnotationCreated={handleAnnotationCreated}
                onAnnotationDeleted={handleAnnotationDeleted}
                onClearSelection={() => setSelection(null)}
                onOpenNotes={() => setNotesOpen((open) => !open)}
                annotationMode={annotationMode}
                annotationColor={annotationColor}
                annotationStrokeWidth={annotationStrokeWidth}
                annotationsVisible={annotationsVisible}
                onAnnotationModeChange={setAnnotationMode}
                onAnnotationColorChange={setAnnotationColor}
                onAnnotationStrokeWidthChange={setAnnotationStrokeWidth}
                onAnnotationsVisibilityChange={() => setAnnotationsVisible((v) => !v)}
                onDeleteCurrentQuestionAnnotations={deleteCurrentGroupAnnotations}
                onUndoAnnotation={undoAnnotation}
                onRedoAnnotation={redoAnnotation}
                canUndoAnnotation={undoStack.length > 0}
                canRedoAnnotation={redoStack.length > 0}
              />
            )}
            {counts.incorrect > 0 && (
              <ToeicWrongQuestionRetryButton sourceAttemptId={attemptId} />
            )}
          </div>
        </div>

        {/* Part & Status filter strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-pink-100/80 bg-[#FFF9FB] px-3 py-1.5 sm:px-5">
          <div
            className="flex items-center gap-1.5 overflow-x-auto"
            role="tablist"
            aria-label="Lọc Part xem lại"
          >
            {availableParts.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setPart("all");
                  setGroupIndex(0);
                }}
                aria-pressed={part === "all"}
                className={`min-h-8 shrink-0 rounded-lg px-3 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                  part === "all"
                    ? "bg-[#F472B6] text-white"
                    : "text-slate-600 hover:bg-pink-50"
                }`}
              >
                Tất cả Part
              </button>
            )}
            {availableParts.map((candidate) => (
              <button
                key={candidate}
                type="button"
                onClick={() => {
                  setPart(candidate);
                  setGroupIndex(0);
                }}
                aria-pressed={part === candidate}
                className={`min-h-8 shrink-0 rounded-lg px-3 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                  part === candidate
                    ? "bg-[#F472B6] text-white"
                    : "text-slate-600 hover:bg-pink-50"
                }`}
              >
                Part {candidate}
              </button>
            ))}
          </div>

          <div
            className="flex items-center gap-1.5 overflow-x-auto"
            role="group"
            aria-label="Lọc trạng thái câu"
          >
            {statusFilters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => {
                  setStatusFilter(filter.id);
                  setGroupIndex(0);
                }}
                aria-pressed={statusFilter === filter.id}
                className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                  statusFilter === filter.id
                    ? "border-pink-400 bg-pink-50 text-pink-800"
                    : "border-pink-100 bg-white text-slate-600 hover:border-pink-200"
                }`}
              >
                <span>{filter.label}</span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-600">
                  {filter.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main split-pane review workspace */}
      <div className="relative flex-1 min-h-0 w-full overflow-y-auto pb-16">
        {(learningError || partError || annotationError) && (
          <div className="mx-3 mt-3 space-y-2 sm:mx-5">
            {annotationError && (
              <p
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                role="alert"
              >
                {annotationError}
              </p>
            )}
            {learningError && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                role="alert"
              >
                <span>Chưa tải được lời giải: {learningError.message}</span>
                <button
                  type="button"
                  onClick={loadLearning}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-white px-2.5 font-bold"
                >
                  <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" /> Thử lại
                </button>
              </div>
            )}
            {partError && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                role="alert"
              >
                <span>Chưa tải được nội dung câu hỏi: {partError.message}</span>
                <button
                  type="button"
                  onClick={() => loadPartContent(review.testId, availableParts)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-white px-2.5 font-bold"
                >
                  <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" /> Thử lại
                </button>
              </div>
            )}
          </div>
        )}

        {(learningLoading || partLoading) && (
          <div
            className="flex min-h-[360px] items-center justify-center text-sm text-slate-500"
            role="status"
          >
            <LoaderCircle
              className="mr-2 h-5 w-5 animate-spin text-[#F472B6]"
              aria-hidden="true"
            />
            Đang tải nội dung xem lại…
          </div>
        )}

        {!learningLoading && !partLoading && !activeGroup && (
          <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-[#FBCFE8] bg-white p-10 text-center shadow-sm">
            <p className="text-base font-extrabold text-[#493B42]">
              Không có câu hỏi phù hợp với bộ lọc hiện tại.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Hãy thử chọn lại trạng thái “Tất cả” hoặc chuyển sang Part khác.
            </p>
            <button
              type="button"
              onClick={() => {
                setPart("all");
                setStatusFilter("all");
                setGroupIndex(0);
              }}
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#F472B6] px-4 text-sm font-bold text-white"
            >
              Xem tất cả câu
            </button>
          </div>
        )}

        {!learningLoading && !partLoading && activeGroup && activePrimaryItem && (
          <div
            className="relative border-b border-[#FCE7F3] bg-white"
            data-toeic-lookup-content
            onMouseUp={() => {
              const draft = buildSelectionDraft(window.getSelection());
              if (!draft) return;
              if (annotationMode !== "highlight" && annotationMode !== "underline") {
                setSelection(draft);
                return;
              }
              const type = annotationMode;
              window.getSelection()?.removeAllRanges();
              setSelection(null);
              void createToeicAnnotatorAnnotation({
                testId: review.testId,
                ...draft,
                annotationType: type,
                color: annotationColor,
                strokeWidth: annotationStrokeWidth,
                geometry: null,
                textContent: null,
                comment: draft.comment ?? null,
              })
                .then(handleAnnotationCreated)
                .catch((cause) =>
                  setAnnotationError(
                    cause instanceof Error ? cause.message : "Không thể lưu đánh dấu.",
                  ),
                );
            }}
          >
            <ToeicSplitPaneLayout
              hasLeftContent={hasLeftContent}
              desktopHeightClass="lg:h-[calc(100dvh-10.25rem)]"
              left={
                <div className="relative space-y-4">
                  <ToeicAnnotatorOverlay
                    surfaceId="left"
                    testId={review.testId}
                    questionId={activePrimaryItem.questionId}
                    questionIds={groupQuestionIds}
                    annotations={annotations}
                    visible={annotationsVisible}
                    tool={annotationMode}
                    color={annotationColor}
                    strokeWidth={annotationStrokeWidth}
                    onCreated={handleAnnotationCreated}
                    onDeleted={handleAnnotationDeleted}
                    onError={setAnnotationError}
                  />
                  {activePassage && (
                    <div
                      className="relative space-y-4"
                      data-toeic-anchor-id={makeLeftBlockAnchorId("passage")}
                    >
                      <ToeicPassageRenderer
                        passage={activePassage}
                        annotations={activeAnnotations}
                      />
                      {activePassage.imagePath && (
                        <ToeicMediaView
                          testId={review.testId}
                          path={activePassage.imagePath}
                          kind="image"
                          alt="Hình minh họa của đoạn TOEIC"
                          mediaClient={mediaClient}
                        />
                      )}
                    </div>
                  )}
                  {(activePassage?.audioPath || firstContent?.audioPath) && (
                    <ToeicMediaView
                      key={`review-audio:${activeGroup.id}`}
                      testId={review.testId}
                      path={activePassage?.audioPath ?? firstContent?.audioPath ?? null}
                      kind="audio"
                      mediaClient={mediaClient}
                    />
                  )}
                  {firstContent?.imagePath && (
                    <div
                      className="relative"
                      data-toeic-anchor-id={makeLeftBlockAnchorId("media")}
                    >
                      <ToeicMediaView
                        testId={review.testId}
                        path={firstContent.imagePath}
                        kind="image"
                        alt={`Hình ảnh câu ${activePrimaryItem.questionNumber}`}
                        mediaClient={mediaClient}
                      />
                    </div>
                  )}
                  {activePassageLearning && (
                    <ToeicLearningContentPanel
                      explanationEn={null}
                      explanationVi={null}
                      aiExplanation={null}
                      transcript={activePassageLearning.transcript}
                      translation={activePassageLearning.translation}
                      vocabulary={null}
                      onSaveVocabulary={setVocabularyToSave}
                    />
                  )}
                </div>
              }
              right={
                <div className="relative space-y-5">
                  <ToeicAnnotatorOverlay
                    surfaceId="right"
                    testId={review.testId}
                    questionId={activePrimaryItem.questionId}
                    questionIds={groupQuestionIds}
                    annotations={annotations}
                    visible={annotationsVisible}
                    tool={annotationMode}
                    color={annotationColor}
                    strokeWidth={annotationStrokeWidth}
                    onCreated={handleAnnotationCreated}
                    onDeleted={handleAnnotationDeleted}
                    onError={setAnnotationError}
                  />

                  {activeGroup.items.length > 1 && (
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-200 px-2 py-1 text-xs font-bold text-slate-700">
                        Nhóm câu {activeGroup.items[0]?.questionNumber}–
                        {activeGroup.items[activeGroup.items.length - 1]?.questionNumber}
                      </span>
                      <span className="text-xs text-slate-600">
                        ({activeGroup.items.length} câu hỏi)
                      </span>
                    </div>
                  )}

                  {activeGroup.items.map((item) => {
                    const content = questionById.get(item.questionId);
                    const learning = learningByQuestion.get(item.questionId);
                    const unanswered = item.selectedAnswer === null;
                    const correct = item.isCorrect === true;
                    const stemAnnotations = activeAnnotations.filter(
                      (annotation) =>
                        annotation.questionId === item.questionId &&
                        annotation.documentIndex === null &&
                        !annotation.comment?.startsWith("option:"),
                    );
                    return (
                      <article
                        key={item.questionId}
                        className="space-y-4 rounded-2xl border border-pink-200/80 bg-white p-4 shadow-[0_0_0_2px_rgba(244,114,182,0.08)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h2
                            className="relative text-base font-extrabold leading-7 text-[#493B42] sm:text-lg"
                            data-toeic-text-target="question"
                            data-toeic-text-target-id={item.questionId}
                            data-toeic-anchor-id={makeStemAnchorId(item.questionId)}
                          >
                            <span>{item.questionNumber}. </span>
                            <ToeicAnnotatedText
                              text={content?.questionText || "Hãy chọn đáp án phù hợp."}
                              annotations={stemAnnotations}
                            />
                          </h2>
                          <div className="flex shrink-0 items-center gap-2">
                            {item.isFlagged && (
                              <Flag
                                className="h-4 w-4 fill-amber-400 text-amber-500"
                                aria-label="Đã đánh dấu"
                              />
                            )}
                            {unanswered ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-700 ring-1 ring-orange-200">
                                <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
                                Bỏ trống
                              </span>
                            ) : correct ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Đúng
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200">
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Sai (chọn {item.selectedAnswer})
                              </span>
                            )}
                          </div>
                        </div>

                        <ReviewAnswerOptions
                          question={item}
                          content={content}
                          annotations={activeAnnotations}
                          annotatingText={annotatingText}
                        />

                        {learning && (
                          <ToeicLearningContentPanel
                            explanationEn={learning.explanationEn}
                            explanationVi={learning.explanationVi}
                            aiExplanation={learning.aiExplanation}
                            transcript={activePassage ? null : learning.transcript}
                            translation={activePassage ? null : learning.translation}
                            vocabulary={
                              activeGroup.items.length === 1 ? learning.vocabulary : null
                            }
                            onSaveVocabulary={setVocabularyToSave}
                          />
                        )}
                      </article>
                    );
                  })}

                  {activeGroup.items.length > 1 && groupVocabulary && (
                    <ToeicLearningContentPanel
                      explanationEn={null}
                      explanationVi={null}
                      aiExplanation={null}
                      transcript={null}
                      translation={null}
                      vocabulary={groupVocabulary}
                      onSaveVocabulary={setVocabularyToSave}
                    />
                  )}
                </div>
              }
            />
          </div>
        )}
      </div>

      {/* Bottom fixed navigation bar matching Practice */}
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-pink-100 bg-white/95 px-3 py-2 backdrop-blur-md sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ToeicPracticeDictionary
              testId={review.testId}
              test={partPayloads[0]?.test}
              enabledForSelection={annotationMode === "select" && !drawerOpen}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGroupIndex((i) => Math.max(0, i - 1))}
              disabled={safeGroupIndex <= 0}
              aria-label="Nhóm câu trước"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-pink-200 bg-white text-[#9D174D] hover:bg-pink-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              disabled={groups.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-3.5 text-sm font-black text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">
                {activePrimaryItem ? activePrimaryItem.questionNumber : 0}/{review.items.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setGroupIndex((i) => Math.min(Math.max(0, groups.length - 1), i + 1))
              }
              disabled={safeGroupIndex >= groups.length - 1}
              aria-label="Nhóm câu tiếp theo"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-pink-200 bg-white text-[#9D174D] hover:bg-pink-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>

      {/* Review Question Navigator Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[2px]"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            aria-label="Danh sách câu xem lại"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-pink-100 px-5 py-4">
              <div>
                <h2 className="text-base font-black text-[#493B42]">
                  Bảng câu hỏi xem lại
                </h2>
                <p className="text-xs text-slate-500">
                  Xanh: Đúng · Đỏ: Sai · Xám: Bỏ trống
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng bảng câu hỏi"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-pink-100 text-slate-600 hover:bg-pink-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
                {filteredItems.map((item) => {
                  const targetGroupIdx = groups.findIndex((g) =>
                    g.items.some((gi) => gi.questionId === item.questionId),
                  );
                  const isCurrent = activeGroup?.items.some(
                    (gi) => gi.questionId === item.questionId,
                  );
                  const tone =
                    item.selectedAnswer === null
                      ? "border-slate-200 bg-slate-50 text-slate-600"
                      : item.isCorrect
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-rose-300 bg-rose-50 text-rose-700";
                  return (
                    <button
                      key={item.questionId}
                      type="button"
                      onClick={() => {
                        if (targetGroupIdx >= 0) setGroupIndex(targetGroupIdx);
                        setDrawerOpen(false);
                      }}
                      className={`relative flex h-10 items-center justify-center rounded-xl border text-xs font-extrabold tabular-nums transition-colors ${tone} ${
                        isCurrent ? "ring-2 ring-[#F472B6] ring-offset-1" : ""
                      }`}
                    >
                      {item.questionNumber}
                      {item.isFlagged && (
                        <span
                          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-white"
                          aria-label="Đã gắn cờ"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}

      {activePrimaryItem && (
        <ToeicNotesDrawer
          open={notesOpen}
          onClose={() => setNotesOpen(false)}
          testId={review.testId}
          questionId={activePrimaryItem.questionId}
          testName={testName}
          part={activePrimaryItem.part}
          questionNumber={activePrimaryItem.questionNumber}
          noteScope={noteScope}
          onNoteScopeChange={setNoteScope}
        />
      )}

      <ToeicVocabularySaveDialog
        testId={review.testId}
        item={vocabularyToSave}
        open={vocabularyToSave !== null}
        onClose={() => setVocabularyToSave(null)}
      />
    </main>
  );
}
