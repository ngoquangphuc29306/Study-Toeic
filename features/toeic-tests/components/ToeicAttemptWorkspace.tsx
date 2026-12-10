"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStudyTime } from "@/features/gamification/hooks/useStudyTime";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flag,
  Grid2X2,
  LoaderCircle,
  LogOut,
  RefreshCcw,
  ShoppingBasket,
  Strikethrough,
} from "lucide-react";
import type {
  ToeicAttemptAnswerMutation,
  ToeicAttemptAnswerState,
  ToeicAttemptSession,
} from "../attemptContracts";
import type { ToeicOptionKey, ToeicTestPart } from "../types";
import {
  buildToeicAttemptContentModel,
  type ToeicAttemptContentQuestion,
} from "../contentModel";
import {
  getToeicAttemptSession,
  abandonToeicAttempt,
  recordToeicActiveDuration,
  saveToeicAttemptAnswers,
} from "../services/toeicAttemptService";
import { submitToeicAttempt } from "../services/toeicSubmissionService";
import { ToeicPartContentCache } from "../services/toeicPartContentCache";
import { createAttemptResources, takeAttemptLaunch, type UpcomingMedia } from "../services/toeicAttemptLaunch";
import { getToeicMediaGroupKey, getAdjacentToeicGroupIndex } from "../services/toeicMediaGroup";
import {
  decideToeicNavigation,
  type ToeicNavigationAction,
} from "../services/toeicNavigationPolicy";
import { getRemainingToeicSeconds, getServerClockOffsetMs } from "../timer";
import { useToeicExamMediaController } from "../hooks/useToeicExamMediaController";
import { useToeicAutosaveController } from "../services/toeicAutosaveController";
import {
  ToeicQuestionDrawer,
  type ToeicQuestionDrawerFilter,
} from "./ToeicQuestionDrawer";
import { checkToeicPracticeAnswer } from "../services/toeicLearningService";
import {
  buildSelectionDraft,
  type ToeicTextSelectionDraft,
} from "../services/toeicAnnotationAnchoring";
import {
  makeLeftBlockAnchorId,
  makeOptionAnchorId,
  makeStemAnchorId,
} from "../services/toeicAnnotatorAnchor";
import { createToeicAnnotatorAnnotation, deleteToeicAnnotation, listToeicAnnotations } from "../services/toeicToolService";
import type { ToeicAnnotationTool, ToeicTextAnnotation } from "../toolContracts";
import type {
  ToeicLearningVocabularyContent,
  ToeicLearningVocabularyItem,
  ToeicPracticeFeedback,
} from "../learningContracts";
import { ToeicPassageRenderer } from "./ToeicPassageRenderer";
import { ToeicMediaView } from "./ToeicMediaView";
import { ToeicAbandonDialog } from "./ToeicAbandonDialog";
import { ToeicSubmitDialog } from "./ToeicSubmitDialog";
import { ToeicPracticeFeedbackPanel } from "./ToeicPracticeFeedbackPanel";
import { ToeicLearningContentPanel } from "./ToeicLearningContentPanel";
import { ToeicVocabularySaveDialog } from "./ToeicVocabularySaveDialog";
import { ToeicAnnotatedText } from "./ToeicAnnotatedText";
import { ToeicAnnotatorOverlay } from "./ToeicAnnotatorOverlay";
import {
  DictationTool,
  ToeicLearningToolsPanel,
} from "./ToeicLearningToolsPanel";

import { ToeicListeningExercise } from "./ToeicListeningExercise";
import { ToeicPracticeDictionary } from "./ToeicPracticeDictionary";
import { useToeicListeningContent } from "../hooks/useToeicListeningContent";
import { ToeicExamTimer, formatToeicTime } from "./workspace/ToeicExamTimer";
import { ToeicSplitPaneLayout } from "./workspace/ToeicSplitPaneLayout";
import { ToeicShortcutsPopover } from "./workspace/ToeicShortcutsPopover";
import { ToeicNotesDrawer } from "./workspace/ToeicNotesDrawer";
import { ToeicVocabularyBasketDrawer } from "./workspace/ToeicVocabularyBasketDrawer";
import {
  listSavedToeicVocabulary,
  normalizeToeicVocabularyWord,
  saveToeicCard,
} from "../services/toeicVocabularyAdapter";

const OPTION_KEYS: ReadonlyArray<ToeicOptionKey> = ["A", "B", "C", "D"];
const PARTS: ReadonlyArray<ToeicTestPart> = [1, 2, 3, 4, 5, 6, 7];
const GROUPED_PASSAGE_PARTS = new Set<ToeicTestPart>([3, 4, 6, 7]);
const MEDIA_LOOKAHEAD_QUESTIONS = 6;

type LocalAnswer = Pick<
  ToeicAttemptAnswerState,
  "selectedAnswer" | "isFlagged" | "answeredAt" | "timeSpentSeconds"
>;

function emptyAnswer(): LocalAnswer {
  return {
    selectedAnswer: null,
    isFlagged: false,
    answeredAt: null,
    timeSpentSeconds: null,
  };
}

function sessionAnswersToMap(
  session: ToeicAttemptSession,
): Record<string, LocalAnswer> {
  return Object.fromEntries(
    session.answers.map((answer) => [
      answer.questionId,
      {
        selectedAnswer: answer.selectedAnswer,
        isFlagged: answer.isFlagged,
        answeredAt: answer.answeredAt,
        timeSpentSeconds: answer.timeSpentSeconds,
      },
    ]),
  );
}

function AutosaveIndicator({
  status,
  pendingCount,
  onRetry,
}: {
  status: string;
  pendingCount: number;
  onRetry: () => void;
}) {
  if (status === "error")
    return (
      <div
        className="flex items-center gap-2 text-xs font-semibold text-[#9D174D]"
        role="status"
      >
        <span>Chưa lưu được</span>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#FFF1F2] px-2 text-[#9D174D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
        >
          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" /> Thử lại
        </button>
      </div>
    );
  if (status === "saving")
    return (
      <span
        className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500"
        role="status"
      >
        <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />{" "}
        Đang lưu{pendingCount ? ` · ${pendingCount} thay đổi` : ""}
      </span>
    );
  if (status === "saved")
    return (
      <span className="text-xs font-semibold text-emerald-600" role="status">
        Đã lưu
      </span>
    );
  if (status === "pending")
    return (
      <span className="text-xs font-semibold text-gray-500" role="status">
        Chờ lưu{pendingCount ? ` · ${pendingCount}` : ""}
      </span>
    );
  return (
    <span className="text-xs font-semibold text-gray-500" role="status">
      Phiên đang sẵn sàng
    </span>
  );
}

function AnswerOptions({
  question,
  answer,
  disabled,
  compact,
  listeningRows,
  grade,
  feedback,
  annotations = [],
  annotatingText = false,
  eliminated = [],
  onToggleEliminate,
  onSelect,
}: {
  question: ToeicAttemptContentQuestion;
  answer: LocalAnswer;
  disabled: boolean;
  compact: boolean;
  grade?: (questionId: string, selected: ToeicOptionKey, signal: AbortSignal) => Promise<void>;
  listeningRows?: readonly {label?: string; text: string; translation?: string}[];
  /** Answer-key data is only present after the authorized Practice feedback RPC. */
  feedback?: ToeicPracticeFeedback | null;
  annotations?: ReadonlyArray<ToeicTextAnnotation>;
  annotatingText?: boolean;
  eliminated?: ReadonlyArray<ToeicOptionKey>;
  onToggleEliminate?: (option: ToeicOptionKey) => void;
  onSelect: (option: ToeicOptionKey) => void;
}) {
  const selected = answer.selectedAnswer;
  useEffect(() => {
    if (!grade || !selected || feedback) return;
    const controller = new AbortController();
    void grade(question.ref.questionId, selected, controller.signal);
    return () => controller.abort();
  }, [grade, selected, feedback, question.ref.questionId]);
  const visibleOptions = OPTION_KEYS.filter(
    (option) => (question.ref.part !== 2 || option !== "D") && Boolean(question.question.options[option]),
  );
  return (
    <div className="grid gap-2.5" role="group" aria-label="Các lựa chọn trả lời">
      {visibleOptions.map((option, optionIdx) => {
        const row = listeningRows?.find(item => item.label === option);
        const optionText = row?.text || question.question.options[option] || "";
        const optionAnnotations = annotations.filter(
          (annotation) =>
            annotation.questionId === question.question.id &&
            annotation.comment === `option:${option}`,
        );
        const isEliminated = !feedback && eliminated.includes(option);
        const optionStatus = feedback
          ? option === feedback.correctAnswer
            ? "correct"
            : option === feedback.selectedAnswer
              ? "incorrect"
              : "neutral"
          : answer.selectedAnswer === option
            ? "selected"
            : "neutral";
        const buttonClass =
          optionStatus === "correct"
            ? "border-emerald-500 bg-emerald-50/90 text-emerald-800 shadow-[0_0_0_1px_rgba(16,185,129,0.2)]"
            : optionStatus === "incorrect"
              ? "border-rose-400 bg-rose-50/90 text-rose-800 shadow-[0_0_0_1px_rgba(244,63,94,0.18)]"
              : optionStatus === "selected"
                ? "border-[#EC4899] bg-[#FFF1F2] text-[#9D174D] shadow-[0_0_0_1px_rgba(236,72,153,0.18)]"
                : isEliminated
                  ? "border-[#FCE7F3] bg-[#FFFBFD] text-[#9B8591]"
                  : "border-[#FCE7F3] bg-white text-[#493B42] hover:border-[#F9A8D4] hover:bg-[#FFF9FB]";
        return (
          <div
            key={option}
            role="button"
            tabIndex={disabled ? -1 : 0}
            data-toeic-anchor-id={makeOptionAnchorId(question.question.id, option)}
            data-toeic-eliminated={isEliminated ? "true" : undefined}
            onClick={event => {
              const selection = window.getSelection();
              if (disabled || annotatingText || (event.detail && selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode))) return;
              onSelect(option);
            }}
            onContextMenu={event => {
              if (!onToggleEliminate || feedback || annotatingText) return;
              event.preventDefault();
              onToggleEliminate(option);
            }}
            onKeyDown={event => {
              if (disabled || annotatingText) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect(option);
              }
            }}
            aria-disabled={disabled}
            aria-pressed={answer.selectedAnswer === option}
            className={`toeic-option group relative flex min-h-12 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
              annotatingText
                ? "select-text cursor-text"
                : disabled
                  ? "cursor-not-allowed opacity-85"
                  : "cursor-pointer"
            } ${buttonClass}`}
          >
            <span
              aria-hidden="true"
              className={`grid size-5 shrink-0 place-items-center rounded-full border text-xs font-black transition-colors ${
                optionStatus === "correct"
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : optionStatus === "incorrect"
                    ? "border-rose-500 bg-rose-500 text-white"
                    : optionStatus === "selected"
                      ? "border-[#EC4899] bg-[#EC4899] text-white"
                      : "border-[#FBCFE8] bg-[#FFF9FB] text-[#9D174D]"
              }`}
            >
              {optionStatus === "correct" ? "✓" : optionStatus === "incorrect" ? "×" : optionStatus === "selected" ? "•" : option}
            </span>
            <span className={`shrink-0 text-sm font-bold ${isEliminated ? "line-through opacity-55" : ""}`}>({option})</span>
            {!compact && (
              <span
                data-toeic-answer-text
                data-toeic-text-target="question"
                data-toeic-text-target-id={question.question.id}
                data-toeic-option-key={option}
                className={`min-w-0 flex-1 select-text text-sm font-semibold leading-6 ${isEliminated ? "line-through opacity-55" : ""}`}
              >
                <ToeicAnnotatedText text={optionText} annotations={optionAnnotations} />
              </span>
            )}
            {compact && <span className="flex-1" />}
            {!feedback && !annotatingText && onToggleEliminate && (
              <button
                type="button"
                title={isEliminated ? "Bỏ gạch loại trừ" : "Gạch loại trừ đáp án (chuột phải)"}
                aria-label={isEliminated ? `Bỏ gạch đáp án ${option}` : `Gạch loại trừ đáp án ${option}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleEliminate(option);
                }}
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                  isEliminated
                    ? "border-[#F9A8D4] bg-[#FFF1F2] text-[#9D174D] opacity-100"
                    : "border-transparent text-[#9B8591] opacity-0 hover:border-[#FCE7F3] hover:bg-[#FFF1F2] hover:text-[#9D174D] group-hover:opacity-100"
                }`}
              >
                <Strikethrough className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {!feedback && !compact && (
              <kbd
                aria-hidden="true"
                className="hidden shrink-0 rounded border border-[#FCE7F3] bg-[#FFF9FB] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9B8591] sm:inline-flex"
              >
                {optionIdx + 1}
              </kbd>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ToeicAttemptWorkspace({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<ToeicAttemptSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, LocalAnswer>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadedParts, setLoadedParts] = useState<
    Partial<
      Record<
        ToeicTestPart,
        NonNullable<ReturnType<ToeicPartContentCache["getCached"]>>
      >
    >
  >({});
  const [loading, setLoading] = useState(true);
  const [contentLoading, setContentLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [contentError, setContentError] = useState<Error | null>(null);
  const [isExpired, setIsExpired] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitBusy, setExitBusy] = useState(false);
  const [exitError, setExitError] = useState<string | null>(null);
  const exitLockRef = useRef(false);
  const [abandonOpen, setAbandonOpen] = useState(false);
  const [abandonBusy, setAbandonBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [practiceFeedbackByQuestion, setPracticeFeedbackByQuestion] = useState<
    Record<string, ToeicPracticeFeedback>
  >({});
  const [immediate, setImmediate] = useState(true);
  const [practiceFeedbackErrors, setPracticeFeedbackErrors] = useState<
    Record<string, Error>
  >({});
  const [vocabularyToSave, setVocabularyToSave] =
    useState<ToeicLearningVocabularyItem | null>(null);
  const [annotations, setAnnotations] = useState<
    ReadonlyArray<ToeicTextAnnotation>
  >([]);
  const [annotationMode, setAnnotationMode] = useState<ToeicAnnotationTool>("select");
  const [annotationColor, setAnnotationColor] = useState("#FDE68A");
  const [annotationStrokeWidth, setAnnotationStrokeWidth] = useState(2);
  const [annotationsVisible, setAnnotationsVisible] = useState(true);
  const [annotationUndoStack, setAnnotationUndoStack] = useState<ReadonlyArray<ToeicTextAnnotation>>([]);
  const [annotationRedoStack, setAnnotationRedoStack] = useState<ReadonlyArray<ToeicTextAnnotation>>([]);
  const [annotationError, setAnnotationError] = useState<string | null>(null);
  const [selection, setSelection] = useState<ToeicTextSelectionDraft | null>(
    null,
  );
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteFilter, setPaletteFilter] = useState<ToeicQuestionDrawerFilter | null>(null);
  const [noteScope, setNoteScope] = useState<"question" | "test">("question");
  const [notesPanelOpen, setNotesPanelOpen] = useState(false);
  const [basketOpen, setBasketOpen] = useState(false);
  const [eliminatedByQuestion, setEliminatedByQuestion] = useState<
    Record<string, ReadonlyArray<ToeicOptionKey>>
  >({});
  const [savedVocabWords, setSavedVocabWords] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [savingAllVocabulary, setSavingAllVocabulary] = useState(false);
  const submitKeyRef = useRef<string | null>(null);
  const answersVersionRef = useRef<number | undefined>(undefined);
  const [resources, setResources] = useState(createAttemptResources);
  const { parts: partCache, media: mediaClient } = resources;
  const expiryChecked = useRef(false);
  const mountedRef = useRef(true);

  const save = useCallback(
    async (input: Parameters<typeof saveToeicAttemptAnswers>[0]) => {
      const result = await saveToeicAttemptAnswers({ ...input, expectedAnswersVersion: answersVersionRef.current });
      answersVersionRef.current = result.answersVersion;
      return result;
    },
    [],
  );
  const autosaveOptions = useMemo(
    () => ({ attemptId, save, debounceMs: 650 }),
    [attemptId, save],
  );
  const autosave = useToeicAutosaveController(autosaveOptions);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const launch = takeAttemptLaunch(attemptId);
      const nextSession = launch?.session ?? await getToeicAttemptSession(attemptId);
      if (launch && mountedRef.current) setResources(launch.resources);
      if (!mountedRef.current) return;
      answersVersionRef.current = nextSession.answersVersion;
      setSession(nextSession);
      setAnswers(sessionAnswersToMap(nextSession));
      setIsExpired(nextSession.remainingSeconds === 0 || nextSession.status === "expired");
    } catch (cause) {
      if (!mountedRef.current) return;
      setError(
        cause instanceof Error
          ? cause
          : new Error("Không thể tải phiên luyện đề"),
      );
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) return loadSession(); });
    return () => { active = false; };
  }, [loadSession]);

  useEffect(() => {
    if (!session?.testId || session.mode !== "practice") return;
    let active = true;
    void listToeicAnnotations(session.testId)
      .then((value) => {
        if (active) setAnnotations(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [session?.testId, session?.mode]);

  const currentRef = session?.questions[currentIndex] ?? null;
  const currentPart = currentRef?.part ?? null;
  useStudyTime('toeic', session?.status === 'in_progress' ? attemptId : null, 'reading', undefined,
    currentPart === 6 || currentPart === 7);

  useEffect(() => {
    if (!session || !currentPart || loadedParts[currentPart]) return;
    let active = true;
    // The loading marker mirrors an external async request lifecycle.
    setContentLoading(true);
    setContentError(null);
    void partCache
      .get(session.testId, currentPart)
      .then((payload) => {
        if (active)
          setLoadedParts((current) => ({ ...current, [currentPart]: payload }));
      })
      .catch((cause) => {
        if (active)
          setContentError(
            cause instanceof Error
              ? cause
              : new Error("Không thể tải nội dung Part"),
          );
      })
      .finally(() => {
        if (active) setContentLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentPart, loadedParts, session, partCache]);

  const currentPayload = currentPart ? loadedParts[currentPart] : undefined;

  useEffect(() => {
    if (!session || session.mode !== "practice") return;
    let active = true;
    void listSavedToeicVocabulary(session.testId)
      .then((items) => {
        if (!active) return;
        setSavedVocabWords(
          new Set(items.map((item) => normalizeToeicVocabularyWord(item.word))),
        );
      })
      .catch(() => {
        // Non-blocking: badge state simply starts empty
      });
    return () => {
      active = false;
    };
  }, [session]);

  const toggleEliminateOption = useCallback(
    (questionId: string, option: ToeicOptionKey) => {
      setEliminatedByQuestion((current) => {
        const list = current[questionId] ?? [];
        const next = list.includes(option)
          ? list.filter((item) => item !== option)
          : [...list, option];
        return { ...current, [questionId]: next };
      });
    },
    [],
  );

  const handleSaveAllVocabulary = useCallback(
    async (items: ReadonlyArray<ToeicLearningVocabularyItem>) => {
      if (!session || items.length === 0 || savingAllVocabulary) return;
      const year = currentPayload?.test.year ?? new Date().getFullYear();
      const testName = currentPayload?.test.name ?? "TOEIC Vocabulary";
      setSavingAllVocabulary(true);
      let savedCount = 0;
      const newlySaved: string[] = [];
      try {
        for (const item of items) {
          const meaning = item.meaningVi?.trim();
          if (!meaning) continue;
          try {
            await saveToeicCard(
              session.testId,
              year,
              testName,
              item.word,
              meaning,
              item.partOfSpeech?.trim() || "noun",
            );
            newlySaved.push(normalizeToeicVocabularyWord(item.word));
            savedCount += 1;
          } catch {
            // Continue saving remaining words
          }
        }
        if (newlySaved.length > 0) {
          setSavedVocabWords((prev) => {
            const next = new Set(prev);
            for (const word of newlySaved) next.add(word);
            return next;
          });
          setNotice(`Đã lưu ${savedCount} từ vựng vào Giỏ từ (${testName}).`);
        } else {
          setNotice("Không thể lưu danh sách từ vựng lúc này. Vui lòng thử lại.");
        }
      } finally {
        setSavingAllVocabulary(false);
      }
    },
    [currentPayload?.test.name, currentPayload?.test.year, savingAllVocabulary, session],
  );
  const scopedSession = useMemo(
    () =>
      session && currentPart
        ? {
            ...session,
            questions: session.questions.filter(
              (question) => question.part === currentPart,
            ),
            totalQuestions: session.questions.filter(
              (question) => question.part === currentPart,
            ).length,
          }
        : null,
    [currentPart, session],
  );
  const currentModel = useMemo(
    () =>
      scopedSession && currentPayload
        ? buildToeicAttemptContentModel({
            session: scopedSession,
            partPayloads: [currentPayload],
          })
        : null,
    [currentPayload, scopedSession],
  );
  const currentContent =
    currentModel?.questions.find(
      (item) => item.ref.questionId === currentRef?.questionId,
    ) ?? null;
  const currentMediaGroupKey = currentContent
    ? getToeicMediaGroupKey(currentContent)
    : null;
  const mediaController = useToeicExamMediaController({
    mode: session?.mode ?? "practice",
    part: currentPart ?? 5,
    mediaKey: currentMediaGroupKey,
  });
  const {
    hasEnded: mediaHasEnded,
    hasStarted: mediaHasStarted,
    policy: mediaPolicy,
    handleLoading: handleMediaLoading,
    handleReady: handleMediaReady,
    handlePlaybackStart: markMediaStarted,
    handlePlaybackEnd: markMediaEnded,
    handlePlaybackError: markMediaError,
    handleTimeUpdate: trackMediaTime,
  } = mediaController;

  const groupedContents = useMemo(() => {
    if (
      !currentContent ||
      !currentModel ||
      !GROUPED_PASSAGE_PARTS.has(currentContent.ref.part)
    )
      return currentContent ? [currentContent] : [];
    if (currentContent.question.passageId) {
      return currentModel.questions
        .filter(
          (item) => item.question.passageId === currentContent.question.passageId,
        )
        .sort(
          (left, right) =>
            left.question.questionNumber - right.question.questionNumber,
        );
    }
    if (currentMediaGroupKey?.startsWith("audio:")) {
      return currentModel.questions
        .filter((item) => getToeicMediaGroupKey(item) === currentMediaGroupKey)
        .sort(
          (left, right) =>
            left.question.questionNumber - right.question.questionNumber,
        );
    }
    return [currentContent];
  }, [currentContent, currentMediaGroupKey, currentModel]);
  const currentAnswer = currentRef
    ? (answers[currentRef.questionId] ?? emptyAnswer())
    : emptyAnswer();
  const [exerciseMode, setExerciseMode] = useState<"blanks" | "flip" | null>(null);
  const practiceListening = session?.mode === "practice" && currentPart !== null && currentPart <= 4;
  const exercise = practiceListening ? exerciseMode : null;
  const optionListening = currentPart === 1 || currentPart === 2;
  const revealChoices = practiceListening && optionListening && immediate && Boolean(currentRef && practiceFeedbackByQuestion[currentRef.questionId]);
  const listeningContent = useToeicListeningContent(attemptId, groupedContents[0]?.ref.questionId ?? "", Boolean(exercise || revealChoices));
  const currentAnnotations = useMemo(
    () =>
      annotationsVisible ? annotations.filter(
        (annotation) =>
          annotation.questionId === currentRef?.questionId ||
          annotation.passageId === currentContent?.passage?.id,
      ) : [],
    [annotations, annotationsVisible, currentContent?.passage?.id, currentRef?.questionId],
  );
  const handleAnnotationCreated = useCallback((annotation: ToeicTextAnnotation) => {
    setAnnotations((current) => [...current, annotation]);
    setAnnotationUndoStack((current) => [...current, annotation]);
    setAnnotationRedoStack([]);
  }, []);
  const handleAnnotationDeleted = useCallback((id: string) => {
    setAnnotations((current) => current.filter((annotation) => annotation.id !== id));
  }, []);
  const undoAnnotation = useCallback(async () => {
    const annotation = annotationUndoStack.at(-1);
    if (!annotation) return;
    try {
      await deleteToeicAnnotation(annotation.id);
      handleAnnotationDeleted(annotation.id);
      setAnnotationUndoStack((current) => current.slice(0, -1));
      setAnnotationRedoStack((current) => [...current, annotation]);
    } catch (cause) { setAnnotationError(cause instanceof Error ? cause.message : "Không thể hoàn tác annotation."); }
  }, [annotationUndoStack, handleAnnotationDeleted]);
  const redoAnnotation = useCallback(async () => {
    const annotation = annotationRedoStack.at(-1);
    if (!annotation) return;
    try {
      const restored = await createToeicAnnotatorAnnotation({
        testId: annotation.testId, questionId: annotation.questionId, passageId: annotation.passageId,
        documentIndex: annotation.documentIndex, startOffset: annotation.startOffset, endOffset: annotation.endOffset,
        quote: annotation.quote, annotationType: annotation.annotationType, color: annotation.color,
        strokeWidth: annotation.strokeWidth, geometry: annotation.geometry, textContent: annotation.textContent, comment: annotation.comment,
      });
      handleAnnotationCreated(restored);
      setAnnotationRedoStack((current) => current.slice(0, -1));
    } catch (cause) { setAnnotationError(cause instanceof Error ? cause.message : "Không thể làm lại annotation."); }
  }, [annotationRedoStack, handleAnnotationCreated]);
  const deleteCurrentQuestionAnnotations = useCallback(async () => {
    const targets = annotations.filter(
      (annotation) =>
        annotation.questionId === currentRef?.questionId ||
        annotation.passageId === currentContent?.passage?.id,
    );
    try {
      await Promise.all(targets.map((annotation) => deleteToeicAnnotation(annotation.id)));
      const ids = new Set(targets.map((annotation) => annotation.id));
      setAnnotations((current) => current.filter((annotation) => !ids.has(annotation.id)));
      setAnnotationUndoStack((current) => current.filter((annotation) => !ids.has(annotation.id)));
    } catch (cause) { setAnnotationError(cause instanceof Error ? cause.message : "Không thể xóa annotation của câu."); }
  }, [annotations, currentContent?.passage?.id, currentRef?.questionId]);
  const currentSelection =
    selection &&
    (selection.questionId === currentRef?.questionId ||
      selection.passageId === currentContent?.passage?.id)
      ? selection
      : null;
  const groupAnsweredCount = useMemo(
    () =>
      groupedContents.filter((item) =>
        Boolean(answers[item.ref.questionId]?.selectedAnswer),
      ).length,
    [answers, groupedContents],
  );
  const allGroupQuestionsAnswered =
    groupedContents.length <= 1 || groupAnsweredCount === groupedContents.length;
  const canRevealGroupFeedback =
    groupedContents.length <= 1 || allGroupQuestionsAnswered;
  const activePracticeFeedback =
    immediate && canRevealGroupFeedback && currentRef
      ? (practiceFeedbackByQuestion[currentRef.questionId] ?? null)
      : null;
  const groupPracticeFeedback =
    immediate && canRevealGroupFeedback
      ? (activePracticeFeedback ??
          groupedContents
            .map((item) => practiceFeedbackByQuestion[item.ref.questionId] ?? null)
            .find((item) => item !== null) ??
          null)
      : null;
  const activePracticeFeedbackError = currentRef
    ? (practiceFeedbackErrors[currentRef.questionId] ?? null)
    : null;
  const canMutate =
    !exitOpen && session?.status === "in_progress" && !isExpired;
  const canSubmit =
    (session?.status === "in_progress" && (session.mode === "practice" || isExpired || (currentPart !== null && currentPart >= 5) || (mediaHasEnded && groupedContents.some(item => item.ref.questionId === session.questions.at(-1)?.questionId)))) ||
    (session?.status === "expired" && session.mode === "exam");
  const serverOffset = useMemo(
    () => (session ? getServerClockOffsetMs(session.serverNow) : 0),
    [session],
  );

  const handleTimerExpire = useCallback(() => {
    setIsExpired(true);
    void autosave.flush();
    if (expiryChecked.current) return;
    expiryChecked.current = true;
    void getToeicAttemptSession(attemptId)
      .then((nextSession) => {
        if (!mountedRef.current) return;
        setSession(nextSession);
        setIsExpired(
          (prev) =>
            prev ||
            nextSession.remainingSeconds === 0 ||
            nextSession.status === "expired",
        );
      })
      .catch(() => undefined);
  }, [attemptId, autosave]);

  useEffect(() => {
    if (session?.status === "submitted")
      router.replace(`/app/tests/attempts/${attemptId}/result`);
  }, [attemptId, router, session?.status]);

  // Measure real active study duration: ticks only while visible & in-progress; pauses on exit/tab-hide.
  useEffect(() => {
    if (session?.status !== "in_progress" || isExpired) return;
    let lastVisibleAt: number | null =
      typeof document !== "undefined" && document.visibilityState === "hidden"
        ? null
        : Date.now();
    let bufferedMs = 0;

    const collect = () => {
      if (lastVisibleAt !== null) {
        bufferedMs += Math.max(0, Date.now() - lastVisibleAt);
        lastVisibleAt = Date.now();
      }
    };

    const flush = () => {
      collect();
      const wholeSeconds = Math.floor(bufferedMs / 1000);
      if (wholeSeconds > 0) {
        bufferedMs -= wholeSeconds * 1000;
        void recordToeicActiveDuration(attemptId, wholeSeconds);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flush();
        lastVisibleAt = null;
      } else {
        lastVisibleAt = Date.now();
      }
    };

    const intervalId = window.setInterval(flush, 15_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [attemptId, isExpired, session?.status]);

  const keyDownHandlerRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    keyDownHandlerRef.current = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        document.querySelector('[aria-modal="true"]:not(dialog), dialog[open]') || event.repeat || target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"], [data-toeic-interactive-editor]',
        )
      )
        return;
      if (session?.mode === "practice" && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        void (event.shiftKey ? redoAnnotation() : undoAnnotation());
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (session?.mode === "practice") {
        const annotatorModes: Record<string, ToeicAnnotationTool> = {
          m: "select", h: "highlight", u: "underline", p: "pen", e: "eraser",
          t: "text", s: "sticky", r: "rectangle", w: "arrow",
        };
        const nextMode = annotatorModes[event.key.toLowerCase()];
        if (nextMode) {
          event.preventDefault();
          setAnnotationMode(nextMode);
          return;
        }
        if (event.key.toLowerCase() === "v") {
          event.preventDefault();
          setAnnotationsVisible((value) => !value);
          return;
        }
      }
      if (event.key >= "1" && event.key <= "4") {
        const option = OPTION_KEYS[Number(event.key) - 1];
        if (option) {
          event.preventDefault();
          updateAnswer(option);
        }
      } else if (["a", "b", "c", "d"].includes(event.key.toLowerCase())) {
        event.preventDefault();
        updateAnswer(event.key.toUpperCase() as ToeicOptionKey);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        requestToeicNavigation({ action: "next" });
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        requestToeicNavigation({ action: "previous" });
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        toggleFlag();
      }
    };
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyDownHandlerRef.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const enqueueAnswer = (questionId: string, next: LocalAnswer) => {
    if (!canMutate) return;
    const mutation: ToeicAttemptAnswerMutation = {
      questionId,
      ...next,
      clientMutationId: crypto.randomUUID(),
    };
    autosave.enqueue(mutation);
  };

  function updateAnswer(option: ToeicOptionKey) {
    if (!currentRef || !canMutate || activePracticeFeedback) return;
    updateAnswerForQuestion(currentRef.questionId, option);
  }

  function updateAnswerForQuestion(
    questionId: string,
    option: ToeicOptionKey,
  ) {
    if (!canMutate || (immediate && canRevealGroupFeedback && practiceFeedbackByQuestion[questionId]) || (currentPart === 2 && option === "D")) return;
    const content = currentModel?.questions.find(item => item.ref.questionId === questionId);
    if (!content?.question.options[option]) return;
    const current = answers[questionId] ?? emptyAnswer();
    const next = {
      ...current,
      selectedAnswer: option,
      answeredAt: new Date().toISOString(),
    };
    setAnswers((previous) => ({ ...previous, [questionId]: next }));
    clearPracticeFeedback(questionId);
    enqueueAnswer(questionId, next);
    if (immediate && session?.mode === "practice") void autosave.flush();
  }

  const gradeAnswer = useCallback(async (questionId: string, selected: ToeicOptionKey, signal: AbortSignal) => {
    try {
      const feedback = await checkToeicPracticeAnswer({ attemptId, questionId });
      if (signal.aborted) return;
      if (feedback.selectedAnswer !== selected) throw new Error("Đáp án đã thay đổi. Hãy thử lại.");
      setPracticeFeedbackByQuestion(current => ({ ...current, [questionId]: feedback }));
    } catch (cause) {
      if (!signal.aborted) setPracticeFeedbackErrors(current => ({
        ...current, [questionId]: cause instanceof Error ? cause : new Error("Không thể kiểm tra đáp án."),
      }));
    }
  }, [attemptId]);
  const grade = session?.mode === "practice" && immediate && canMutate &&
    (autosave.status === "saved" || autosave.status === "idle") ? gradeAnswer : undefined;

  function clearPracticeFeedback(questionId: string) {
    setPracticeFeedbackByQuestion((current) => {
      const next = { ...current };
      delete next[questionId];
      return next;
    });
    setPracticeFeedbackErrors((current) => {
      const next = { ...current };
      delete next[questionId];
      return next;
    });
  }

  function retryQuestion(questionId: string) {
    const next = { ...(answers[questionId] ?? emptyAnswer()), selectedAnswer: null, answeredAt: null };
    setAnswers(current => ({ ...current, [questionId]: next }));
    enqueueAnswer(questionId, next);
    clearPracticeFeedback(questionId);
  }

  const groupVocabulary = useMemo<ToeicLearningVocabularyContent | null>(() => {
    if (groupedContents.length < 2 || !canRevealGroupFeedback) return null;
    const items = new Map<string, ToeicLearningVocabularyItem>();
    const rawEntries = new Set<string>();
    for (const item of groupedContents) {
      const vocabulary =
        practiceFeedbackByQuestion[item.ref.questionId]?.vocabulary;
      if (!vocabulary) continue;
      for (const vocabularyItem of vocabulary.items) {
        const key = `${vocabularyItem.word.trim().toLocaleLowerCase("en-US")}|${vocabularyItem.partOfSpeech ?? ""}`;
        if (!items.has(key)) items.set(key, vocabularyItem);
      }
      if (vocabulary.raw?.trim()) rawEntries.add(vocabulary.raw.trim());
    }
    if (items.size === 0 && rawEntries.size === 0) return null;
    return {
      items: [...items.values()],
      raw: rawEntries.size > 0 ? [...rawEntries].join("\n") : null,
    };
  }, [canRevealGroupFeedback, groupedContents, practiceFeedbackByQuestion]);
  const answeredCount = Object.values(answers).filter(
    (answer) => answer.selectedAnswer !== null,
  ).length;
  const isListening = currentContent?.question.section === "listening";
  const compactListeningChoices =
    optionListening && !revealChoices;
  const showLearningContentBesidePassage =
    session?.mode === "practice" &&
    currentPart !== null &&
    GROUPED_PASSAGE_PARTS.has(currentPart);

  useEffect(() => {
    if (!session || !currentMediaGroupKey || !mediaController.hasStarted) return;
    const next = session.questions.slice(currentIndex + 1).find(ref => {
      if (ref.part !== currentPart) return true;
      const item = currentModel?.questions.find(q => q.ref.questionId === ref.questionId);
      return item && getToeicMediaGroupKey(item) !== currentMediaGroupKey;
    });
    if (!next || next.part > 4) return;
    let active = true;
    void partCache.get(session.testId, next.part).then(payload => {
      if (active) return resources.warmQuestion(payload, next.questionId);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [session, currentIndex, currentPart, currentModel, currentMediaGroupKey, mediaController.hasStarted, partCache, resources]);

  // Sign (one batched request) and pre-fetch the media of the next few questions, including
  // reading parts, so the next screen finds its URLs and images ready.
  useEffect(() => {
    if (!session) return;
    const upcoming: UpcomingMedia[] = [];
    for (const ref of session.questions.slice(currentIndex + 1, currentIndex + 1 + MEDIA_LOOKAHEAD_QUESTIONS)) {
      const payload = partCache.getCached(session.testId, ref.part);
      const question = payload?.questions.find(item => item.id === ref.questionId);
      if (!payload || !question) continue;
      const passage = payload.passages.find(item => item.id === question.passageId);
      upcoming.push({
        audio: passage?.audioPath ?? question.audioPath,
        image: passage?.imagePath ?? question.imagePath,
      });
    }
    if (upcoming.length > 0) resources.warmAhead(session.testId, upcoming);
    // loadedParts: re-run once the current Part's content arrives, which is after the session.
  }, [session, currentIndex, partCache, resources, loadedParts]);

  const getMediaGroupKeyAtIndex = useCallback(
    (index: number) => {
      const question = session?.questions[index];
      if (!question) return null;
      const payload = partCache.getCached(session!.testId, question.part);
      const content = payload?.questions.find(item => item.id === question.questionId);
      if (!content) return `question:${question.questionId}`;
      return getToeicMediaGroupKey({
        ref: question,
        question: content,
        passage: payload?.passages.find(item => item.id === content.passageId) ?? null,
      });
    },
    [session, partCache],
  );

  const navigationContext = useRef({ session, currentIndex });
  useEffect(() => { navigationContext.current = { session, currentIndex }; }, [session, currentIndex]);

  const requestToeicNavigation = useCallback(
    async ({
      action,
      targetIndex,
      targetPart,
      mediaHasEnded: mediaHasEndedOverride = mediaHasEnded,
    }: {
      action: ToeicNavigationAction;
      targetIndex?: number;
      targetPart?: ToeicTestPart;
      mediaHasEnded?: boolean;
    }) => {
      if (!session || !currentRef || currentPart === null) return false;
      let nextIndex = targetIndex;
      if (action === "previous" || action === "next") {
        const adjacent = session.questions[currentIndex + (action === "next" ? 1 : -1)];
        if (adjacent && !partCache.getCached(session.testId, adjacent.part)) {
          try {
            await partCache.get(session.testId, adjacent.part);
          } catch {
            setNotice("Không thể tải nhóm câu. Hãy thử lại.");
            return false;
          }
          if (!mountedRef.current || navigationContext.current.session !== session ||
              navigationContext.current.currentIndex !== currentIndex) return false;
        }
        nextIndex = getAdjacentToeicGroupIndex(currentIndex, session.questions.length, action, getMediaGroupKeyAtIndex);
      }
      if (action === "part-jump") {
        nextIndex = session.questions.findIndex(
          (question) => question.part === targetPart,
        );
      }
      if (action === "auto-advance" && nextIndex === undefined) {
        for (let index = currentIndex + 1; index < session.questions.length; index += 1) {
          if (getMediaGroupKeyAtIndex(index) !== currentMediaGroupKey) {
            nextIndex = index;
            break;
          }
        }
      }
      if (nextIndex === undefined || nextIndex < 0 || nextIndex >= session.questions.length)
        return false;
      const target = session.questions[nextIndex];
      const decision = decideToeicNavigation({
        mode: session.mode,
        action,
        currentPart,
        targetPart: target.part,
        currentPosition: currentIndex,
        targetPosition: nextIndex,
        currentMediaGroupKey,
        targetMediaGroupKey: getMediaGroupKeyAtIndex(nextIndex),
        mediaHasStarted,
        mediaHasEnded: mediaHasEndedOverride,
      });
      if (!decision.allowed) {
        setNotice(decision.reason);
        return false;
      }

      setCurrentIndex(nextIndex);
      return true;
    },
    [
      currentIndex,
      currentMediaGroupKey,
      currentPart,
      currentRef,
      getMediaGroupKeyAtIndex,
      partCache,
      mediaHasEnded,
      mediaHasStarted,
      session,
    ],
  );

  const handlePlaybackEnd = useCallback(() => {
    markMediaEnded();
    if (session?.mode !== "exam" || currentPart === null || currentPart > 4) return;
    requestToeicNavigation({ action: "auto-advance", mediaHasEnded: true });
  }, [currentPart, markMediaEnded, requestToeicNavigation, session?.mode]);

  const handlePlaybackStart = useCallback(() => {

    markMediaStarted();
  }, [markMediaStarted]);

  const handleMediaError = useCallback(
    (mediaError: Error) => {
      markMediaError();
      setNotice(mediaError.message);
    },
    [markMediaError],
  );

  function toggleFlagForQuestion(questionId: string) {
    if (!canMutate) return;
    const current = answers[questionId] ?? emptyAnswer();
    const next = { ...current, isFlagged: !current.isFlagged };
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    enqueueAnswer(questionId, next);
  }

  function toggleFlag() {
    if (!currentRef) return;
    toggleFlagForQuestion(currentRef.questionId);
  }

  const exit = async () => {
    if (exitLockRef.current) return;
    exitLockRef.current = true;
    setExitBusy(true);
    setExitError(null);
    try {
      if (!(await autosave.flush())) {
        throw new Error("Đáp án chưa lưu. Hãy kiểm tra kết nối và thử lại.");
      }
      router.push("/app?tab=toeic-tests");
    } catch (cause) {
      setExitError(cause instanceof Error ? cause.message : "Không thể lưu tiến trình.");
      exitLockRef.current = false;
      setExitBusy(false);
    }
  };
  const abandon = async () => {
    setAbandonBusy(true);
    try {
      const flushed = await autosave.flush();
      if (!flushed)
        throw new Error("Chưa lưu xong đáp án. Hãy thử lại trước khi bỏ bài.");
      await abandonToeicAttempt(attemptId);
      router.push("/app/tests");
    } catch (cause) {
      setNotice(
        cause instanceof Error ? cause.message : "Không thể bỏ bài lúc này.",
      );
      setAbandonBusy(false);
      setAbandonOpen(false);
    }
  };

  const openSubmit = () => {
    if (!canSubmit) return;
    const allowExpiredSubmit = isExpired || session?.status === "expired";
    setSubmitError(
      !allowExpiredSubmit && autosave.status === "error"
        ? "Có thay đổi chưa lưu. Hãy thử lưu lại trước khi nộp bài."
        : null,
    );
    setSubmitOpen(true);
  };

  const retrySubmitAutosave = async () => {
    setSubmitError(null);
    const saved = await autosave.retry();
    if (!saved)
      setSubmitError("Chưa lưu được đáp án. Hãy kiểm tra kết nối và thử lại.");
  };

  const submit = async () => {
    if (!canSubmit || submitBusy) return;
    const allowExpiredSubmit = isExpired || session?.status === "expired";
    if (!allowExpiredSubmit && autosave.status === "error") {
      setSubmitError(
        "Có thay đổi chưa lưu. Hãy thử lưu lại trước khi nộp bài.",
      );
      return;
    }
    setSubmitBusy(true);
    setSubmitError(null);
    try {
      const flushed = await autosave.flush();
      if (!flushed && !allowExpiredSubmit)
        throw new Error(
          "Không thể lưu hết đáp án. Hãy thử lưu lại trước khi nộp.",
        );
      const idempotencyKey = submitKeyRef.current ?? crypto.randomUUID();
      submitKeyRef.current = idempotencyKey;
      const result = await submitToeicAttempt({ attemptId, idempotencyKey, expectedAnswersVersion: answersVersionRef.current });
      router.replace(`/app/tests/attempts/${result.attemptId}/result`);
    } catch (cause) {
      setSubmitError(
        cause instanceof Error ? cause.message : "Không thể nộp bài lúc này.",
      );
      setSubmitBusy(false);
    }
  };

  if (loading)
    return (
      <main className="min-h-screen bg-[#FFF9FA] p-6">
        <div className="mx-auto max-w-7xl animate-pulse space-y-4">
          <div className="h-16 rounded-2xl bg-white" />
          <div className="h-[60vh] rounded-3xl bg-white" />
        </div>
      </main>
    );
  if (error || !session)
    return (
      <main className="min-h-screen bg-[#FFF9FA] p-6">
        <div
          className="mx-auto max-w-xl rounded-3xl border border-[#FBCFE8] bg-white p-8 text-center"
          role="alert"
        >
          <h1 className="text-xl font-extrabold text-[#493B42]">
            Không thể khôi phục phiên
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            {error?.message || "Phiên không còn khả dụng."}
          </p>
          <button
            type="button"
            onClick={() => void loadSession()}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F472B6] px-4 font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
          >
            <RefreshCcw className="h-4 w-4" aria-hidden="true" /> Thử lại
          </button>
        </div>
      </main>
    );
  if (session.status === "abandoned")
    return (
      <main className="min-h-screen bg-[#FFF9FA] p-6">
        <div className="mx-auto max-w-xl rounded-3xl border border-[#FCE7F3] bg-white p-8 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#F472B6]">
            Phiên đã đóng
          </p>
          <h1 className="mt-2 text-2xl font-black text-[#493B42]">
            Phiên đã bỏ
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Phiên này không thể nộp lại.
          </p>
          <button
            type="button"
            onClick={() => router.push("/app/tests")}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F472B6] px-4 font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Về danh sách đề
          </button>
        </div>
      </main>
    );

  const navigationControls = (
    <div className="ml-auto flex items-center gap-2">
      <button
        type="button"
        onClick={() => requestToeicNavigation({ action: "previous" })}
        disabled={
          currentIndex === 0 || (session.mode === "exam" && session.questions[currentIndex - 1]?.part <= 4) ||
          (session.mode === "exam" && currentPart !== null && currentPart <= 4)
        }
        className="toeic-pressable inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl bg-[#F472B6] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:opacity-40"
        aria-label="Câu trước"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => setPaletteOpen((open) => !open)}
        className="toeic-pressable inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-500 px-3 text-sm font-bold tabular-nums text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
        title="Câu đang xem — bấm để mở danh sách câu hỏi"
        aria-label={
          paletteOpen
            ? "Đóng danh sách câu hỏi"
            : "Mở danh sách câu hỏi"
        }
        aria-expanded={paletteOpen}
      >
        <Grid2X2 className="h-4 w-4" aria-hidden="true" />
        <span>
          Câu {currentContent?.question.questionNumber ?? currentIndex + 1}/{session.totalQuestions}
        </span>
      </button>
      <button
        type="button"
        onClick={() => requestToeicNavigation({ action: "next" })}
        disabled={
          currentIndex === session.questions.length - 1 ||
          (session.mode === "exam" && currentPart !== null && currentPart <= 4)
        }
        className="toeic-pressable inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl bg-[#F472B6] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:opacity-40"
        aria-label="Câu tiếp"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  const partProgressMap = new Map<ToeicTestPart, { answered: number; total: number }>();
  for (const q of session.questions) {
    const entry = partProgressMap.get(q.part) ?? { answered: 0, total: 0 };
    entry.total += 1;
    if (answers[q.questionId]?.selectedAnswer) entry.answered += 1;
    partProgressMap.set(q.part, entry);
  }

  const partNavigation = (
    <div
      className={`flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#FCE7F3] bg-white/95 p-1.5 shadow-[0_2px_8px_rgba(236,72,153,0.04)] ${session.mode === "practice" ? "mx-3 mt-2.5 mb-2.5 sm:mx-5" : "mb-3"}`}
      aria-label="Điều hướng Part"
    >
      {PARTS.filter((part) => session.selectedParts.includes(part)).map((part) => {
        const stat = partProgressMap.get(part);
        const isDone = Boolean(stat && stat.total > 0 && stat.answered >= stat.total);
        const isActive = currentPart === part;
        return (
          <button
            key={part}
            type="button"
            onClick={async () => {
              if (await requestToeicNavigation({ action: "part-jump", targetPart: part })) setPaletteOpen(false);
            }}
            disabled={
              session.mode === "exam" &&
              currentPart !== null &&
              (currentPart <= 4 || part < 5)
            }
            className={`toeic-pressable inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm ${
              isActive
                ? "bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white shadow-xs"
                : isDone
                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80"
                  : "text-[#6D5561] hover:bg-[#FFF1F2] hover:text-[#9D174D]"
            }`}
            aria-current={isActive ? "page" : undefined}
          >
            <span>Part {part}</span>
            {stat && stat.total > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  isActive
                    ? "bg-white/20 text-white"
                    : isDone
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-[#FFF7FA] text-[#9D174D]/80"
                }`}
              >
                {stat.answered}/{stat.total}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
  const exercisePanel = exercise && (
    <div aria-live="polite">
      {listeningContent.loading ? <p role="status">Đang tải nội dung nghe…</p> :
        listeningContent.error ? <p role="alert">{String(listeningContent.error)}</p> :
        <ToeicListeningExercise key={currentContent?.passage?.id ?? currentRef?.questionId} mode={exercise} rows={optionListening ? listeningContent.rows.filter(row => row.label) : listeningContent.rows} />}
    </div>
  );
  return (
    <main className="h-[100dvh] overflow-hidden bg-[#FFF9FA] flex flex-col" id="main-content">
      <header
        className={`sticky top-0 z-30 border-b ${session.mode === "exam" ? "border-[#1E3A5F] bg-[#1E3A5F] text-white" : "border-[#FCE7F3] bg-white/95 text-[#493B42] backdrop-blur"}`}
      >
        <div className="mx-auto flex min-h-16 max-w-none flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => { setExitError(null); setExitOpen(true); }}
              className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${session.mode === "exam" ? "bg-white/10 text-white" : "text-pink-900/80 hover:bg-pink-50 hover:text-pink-900"}`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Thoát
            </button>
            <div className="min-w-0 flex-1">
              <p
                className={`${session.mode === "practice" ? "sr-only" : ""} truncate text-[11px] font-bold uppercase tracking-[0.12em] ${session.mode === "exam" ? "text-pink-100" : "text-[#F472B6]"}`}
              >
                {session.mode === "exam" ? "Thi thử TOEIC" : "Luyện tập TOEIC"}
              </p>
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="truncate text-sm font-extrabold sm:text-base">
                  {session.mode === "practice"
                    ? currentPayload?.test.name ?? "TOEIC"
                    : `${isListening ? "Listening" : "Reading"} · Đang xem câu ${currentContent?.question.questionNumber ?? currentIndex + 1}`}
                </h1>
                {session.mode === "practice" && currentPart !== null && (
                  <span className="hidden shrink-0 rounded-full border border-[#FBCFE8] bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9D174D] sm:inline-flex">
                    Part {currentPart}
                  </span>
                )}
                {session.mode === "practice" && (
                  <span
                    className="hidden shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-emerald-700 md:inline-flex"
                    title="Số câu đã chọn đáp án trong phiên này"
                  >
                    Đã trả lời {answeredCount}/{session.totalQuestions}
                  </span>
                )}
              </div>
            </div>
          </div>
          {session.mode === "practice" && (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {currentContent && (
                <ToeicLearningToolsPanel
                  key={currentContent.question.id}
                  testId={session.testId}
                  questionId={currentContent.question.id}
                  listening={practiceListening}
                  exercise={exercise}
                  onExercise={setExerciseMode}
                  notesOpen={notesPanelOpen}
                  annotations={annotations}
                  selection={currentSelection}
                  annotationMode={annotationMode}
                  annotationColor={annotationColor}
                  annotationStrokeWidth={annotationStrokeWidth}
                  annotationsVisible={annotationsVisible}
                  showLabel={false}
                  onOpenNotes={() => setNotesPanelOpen(value => !value)}
                  onAnnotationModeChange={setAnnotationMode}
                  onAnnotationColorChange={setAnnotationColor}
                  onAnnotationStrokeWidthChange={setAnnotationStrokeWidth}
                  onAnnotationsVisibilityChange={() => setAnnotationsVisible((value) => !value)}
                  onDeleteCurrentQuestionAnnotations={deleteCurrentQuestionAnnotations}
                  onUndoAnnotation={undoAnnotation}
                  onRedoAnnotation={redoAnnotation}
                  canUndoAnnotation={annotationUndoStack.length > 0}
                  canRedoAnnotation={annotationRedoStack.length > 0}
                  onAnnotationCreated={handleAnnotationCreated}
                  onAnnotationDeleted={handleAnnotationDeleted}
                  onClearSelection={() => {
                    window.getSelection()?.removeAllRanges();
                    setSelection(null);
                  }}
                />
              )}
              <button
                type="button"
                onClick={openSubmit}
                disabled={!canSubmit || submitBusy}
                className="toeic-pressable inline-flex min-h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-4 text-sm font-bold text-white shadow-sm transition-all hover:from-[#DB2777] hover:to-[#EC4899] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Nộp bài
              </button>
            </div>
          )}
          {session.mode === "exam" && <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {session.mode === "exam" && currentPart !== null && currentPart >= 5 && navigationControls}
            <AutosaveIndicator
              status={autosave.status}
              pendingCount={autosave.pendingCount}
              onRetry={() => void autosave.retry()}
            />
            <span
              className={`rounded-xl px-3 py-2 text-xs font-black tabular-nums sm:text-sm ${session.mode === "exam" ? "bg-white text-[#1E3A5F]" : "bg-emerald-50 text-emerald-700"}`}
            >
              Đã trả lời {answeredCount}/{session.totalQuestions}
            </span>
            <ToeicExamTimer
              session={session}
              serverOffset={serverOffset}
              mode={session.mode}
              onExpire={handleTimerExpire}
            />
            <ToeicShortcutsPopover mode={session.mode} isListening={Boolean(isListening)} placement="bottom" />
            <button
              type="button"
              onClick={openSubmit}
              disabled={!canSubmit || submitBusy}
              className="toeic-pressable inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#F472B6] px-3 text-sm font-bold text-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Nộp bài
            </button>
          </div>}
        </div>
        <div
          role="progressbar"
          aria-label="Tiến độ trả lời"
          aria-valuemin={0}
          aria-valuemax={session.totalQuestions}
          aria-valuenow={answeredCount}
          className={`h-0.5 w-full overflow-hidden ${session.mode === "exam" ? "bg-white/15" : "bg-pink-100/80"}`}
        >
          <div
            className="h-full w-full origin-left bg-[#EC4899] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
            style={{
              transform: `scaleX(${
                session.totalQuestions > 0
                  ? Math.min(1, Math.max(0, answeredCount / session.totalQuestions))
                  : 0
              })`,
            }}
          />
        </div>
      </header>
      <div className={`relative flex-1 min-h-0 w-full overflow-y-auto pb-16 ${session.mode === "exam" ? "px-3 pt-3 sm:px-5" : ""}`}>
        <section className="min-w-0">
          {notice && (
            <p
              className={`rounded-xl border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#9D174D] ${session.mode === "practice" ? "mx-3 mt-3 mb-3 sm:mx-5" : "mb-3"}`}
              role="status"
              aria-live="polite"
            >
              {notice}
            </p>
          )}
          {(session.mode === "exam" || session.selectedParts.length > 1) && partNavigation}
          <div
            className="relative border border-[#FCE7F3] bg-white"
            data-toeic-lookup-content
            onMouseUp={() => {
              const draft = buildSelectionDraft(window.getSelection());
              if (!draft || session.mode !== "practice") return;
              if (annotationMode !== "highlight" && annotationMode !== "underline") { setSelection(draft); return; }
              const type = annotationMode;
              window.getSelection()?.removeAllRanges();
              setSelection(null);
              void createToeicAnnotatorAnnotation({
                testId: session.testId, ...draft, annotationType: type,
                color: annotationColor, strokeWidth: annotationStrokeWidth,
                geometry: null, textContent: null, comment: draft.comment ?? null,
              }).then(handleAnnotationCreated).catch(cause =>
                setAnnotationError(cause instanceof Error ? cause.message : "Không thể lưu đánh dấu."));
            }}
          >
            {annotationError && (
              <p className="relative z-40 mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700" role="alert">
                {annotationError}
              </p>
            )}
            {contentLoading && (
              <div
                className="flex min-h-[420px] items-center justify-center text-sm text-gray-500"
                aria-live="polite"
              >
                <LoaderCircle
                  className="mr-2 h-5 w-5 animate-spin text-[#F472B6]"
                  aria-hidden="true"
                />{" "}
                Đang tải nội dung Part…
              </div>
            )}
            {!contentLoading && contentError && (
              <div
                className="rounded-2xl bg-[#FFF1F2] p-5 text-[#9D174D]"
                role="alert"
              >
                <p className="font-bold">Không thể tải nội dung câu hỏi.</p>
                <button
                  type="button"
                  onClick={() => {
                    if (currentPart) {
                      partCache.clear();
                      setLoadedParts((current) => {
                        const next = { ...current };
                        delete next[currentPart];
                        return next;
                      });
                    }
                  }}
                  className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-3 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
                >
                  <RefreshCcw className="h-4 w-4" aria-hidden="true" /> Thử lại
                </button>
              </div>
            )}
            {!contentLoading && !contentError && currentContent && (
              <ToeicSplitPaneLayout
                hasLeftContent={Boolean(
                  currentContent.passage ||
                    currentContent.question.imagePath ||
                    currentContent.question.audioPath ||
                    (!optionListening && exercise) ||
                    practiceListening ||
                    showLearningContentBesidePassage,
                )}
                desktopHeightClass={
                  session.mode === "practice"
                    ? session.selectedParts.length > 1
                      ? "lg:h-[calc(100dvh-12.5rem)]"
                      : "lg:h-[calc(100dvh-8.25rem)]"
                    : "rounded-2xl lg:h-[calc(100dvh-14rem)]"
                }
                left={
                  <div className="relative space-y-4">
                      {session.mode === "practice" && currentRef && (
                        <ToeicAnnotatorOverlay
                          surfaceId="left"
                          testId={session.testId}
                          questionId={groupedContents[0]?.ref.questionId ?? currentRef.questionId}
                          questionIds={groupedContents.map((item) => item.ref.questionId)}
                          annotations={annotations}
                          visible={annotationsVisible}
                          tool={annotationMode}
                          color={annotationColor}
                          strokeWidth={annotationStrokeWidth}
                          onCreated={handleAnnotationCreated}
                          onDeleted={handleAnnotationDeleted}
                          onError={setAnnotationError}
                        />
                      )}
                      {!(currentContent.passage && currentContent.passage.part >= 6) && <p className="text-sm font-semibold text-slate-900">
                        {currentContent.passage?.title ||
                          (isListening
                            ? currentPart === 1 ? "Select the one statement that best describes what you see in the picture." : "Listen and select the best response."
                            : "Read and select the best answer.")}
                      </p>}
                      {currentContent.passage && (
                        <div className="relative space-y-4" data-toeic-anchor-id={makeLeftBlockAnchorId("passage")}>
                          <ToeicPassageRenderer
                            passage={currentContent.passage}
                            annotations={currentAnnotations}
                            questionJumpItems={
                              currentContent.passage.part === 6
                                ? groupedContents.map((item) => ({
                                    questionId: item.ref.questionId,
                                    questionNumber: item.question.questionNumber,
                                    selectedAnswer:
                                      answers[item.ref.questionId]?.selectedAnswer ?? null,
                                    isCurrent: item.ref.questionId === currentRef?.questionId,
                                  }))
                                : undefined
                            }
                            onSelectQuestion={(questionId, questionNumber) => {
                              const nextIndex = session.questions.findIndex(
                                (q) => q.questionId === questionId,
                              );
                              if (nextIndex >= 0 && (session.mode === "practice" || !isListening)) {
                                void requestToeicNavigation({
                                  action: "group-question",
                                  targetIndex: nextIndex,
                                });
                              }
                              document
                                .querySelector(`[data-toeic-question-card="${questionNumber}"]`)
                                ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                            }}
                          />
                          <ToeicMediaView
                            testId={session.testId}
                            path={currentContent.passage.imagePath}
                            kind="image"
                            alt="Hình minh họa của đoạn TOEIC"
                            mediaClient={mediaClient}
                          />
                        </div>
                      )}
                      {session.mode === "exam" && isListening && !currentContent.passage?.audioPath && !currentContent.question.audioPath && <p role="alert">Đề thiếu audio của câu này. Bạn có thể thoát để giữ bài làm.</p>}
                      {(currentContent.passage?.audioPath ||
                        currentContent.question.audioPath) && (
                        <ToeicMediaView
                          key={`audio:${currentMediaGroupKey}`}
                          testId={session.testId}
                          path={
                            currentContent.passage?.audioPath ??
                            currentContent.question.audioPath
                          }
                          kind="audio"
                          mediaClient={mediaClient}
                          mode={session.mode}
                          part={currentPart ?? 5}
                          mediaKey={currentMediaGroupKey ?? undefined}
                          autoPlay={
                            session.mode === "exam" && currentPart !== null && currentPart <= 4
                          }
                          policy={mediaPolicy}
                          onMediaLoading={handleMediaLoading}
                          onMediaReady={handleMediaReady}
                          onPlaybackStart={handlePlaybackStart}
                          onPlaybackEnd={handlePlaybackEnd}
                          onPlaybackError={handleMediaError}
                          onTimeUpdate={trackMediaTime}
                        />
                      )}
                      {currentContent.question.imagePath && (
                        <div className="relative" data-toeic-anchor-id={makeLeftBlockAnchorId("media")}>
                          <ToeicMediaView
                            testId={session.testId}
                            path={currentContent.question.imagePath}
                            kind="image"
                            alt={`Hình ảnh câu ${currentContent.question.questionNumber}`}
                            mediaClient={mediaClient}
                          />
                        </div>
                      )}
                      {!optionListening && exercisePanel}
                      {practiceListening && (
                        <details
                          key={currentRef?.questionId}
                          className="overflow-hidden rounded-2xl border border-[#FBCFE8] bg-[#FFF9FB]"
                        >
                          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-xs font-extrabold text-[#9D174D] marker:content-none sm:text-sm">
                            <span>Chép chính tả (Dictation)</span>
                            <span className="rounded-md bg-[#FCE7F3] px-2 py-0.5 text-[10px] font-bold text-[#9D174D]">
                              Luyện nghe sâu
                            </span>
                          </summary>
                          <div className="border-t border-[#FCE7F3] bg-white/80 p-3.5">
                            <DictationTool feedback={activePracticeFeedback} />
                          </div>
                        </details>
                      )}
                      {showLearningContentBesidePassage && (
                        <div
                          className="mt-4 space-y-2.5"
                          aria-label="Nội dung học của đoạn"
                        >
                          {(isListening ||
                            groupPracticeFeedback?.transcript) && (
                            <details
                              className="overflow-hidden rounded-2xl border border-[#FBCFE8] bg-[#FFF9FB]"
                              open={Boolean(groupPracticeFeedback?.transcript)}
                            >
                              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-xs font-extrabold text-[#9D174D] marker:content-none sm:text-sm">
                                <span className="flex items-center gap-2">
                                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#FCE7F3] text-[11px] text-[#EC4899]">
                                    ▤
                                  </span>
                                  Transcript
                                </span>
                                <span className="text-[11px] font-semibold text-[#9D174D]/70">
                                  {groupPracticeFeedback?.transcript ? "Đã mở" : "Chưa mở"}
                                </span>
                              </summary>
                              <div className="border-t border-[#FCE7F3] bg-white/85 px-4 py-3 text-sm leading-6 text-[#3F2E37]">
                                {groupPracticeFeedback?.transcript ? (
                                  <p className="whitespace-pre-wrap">
                                    {groupPracticeFeedback.transcript}
                                  </p>
                                ) : (
                                  <p className="text-[#7A5969]">
                                    {groupedContents.length > 1 && !allGroupQuestionsAnswered
                                      ? `Chọn đủ đáp án của cả nhóm (${groupAnsweredCount}/${groupedContents.length} câu) để mở transcript.`
                                      : "Kiểm tra đáp án để mở transcript của đoạn audio."}
                                  </p>
                                )}
                              </div>
                            </details>
                          )}
                          <details
                            className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-emerald-50/45"
                            open={Boolean(groupPracticeFeedback?.translation)}
                          >
                            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-xs font-extrabold text-emerald-800 marker:content-none sm:text-sm">
                              <span className="flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-[11px] text-emerald-700">
                                  A文
                                </span>
                                {isListening
                                  ? "Dịch nghĩa Transcript"
                                  : "Bản dịch đoạn đọc"}
                              </span>
                              <span className="text-[11px] font-semibold text-emerald-700/75">
                                {groupPracticeFeedback?.translation ? "Đã mở" : "Chưa mở"}
                              </span>
                            </summary>
                            <div className="border-t border-emerald-200/60 bg-white/85 px-4 py-3 text-sm leading-6 text-[#3F2E37]">
                              {groupPracticeFeedback?.translation ? (
                                <p className="whitespace-pre-wrap">
                                  {groupPracticeFeedback.translation}
                                </p>
                              ) : (
                                <p className="text-[#7A5969]">
                                  {groupedContents.length > 1 && !allGroupQuestionsAnswered
                                    ? `Chọn đủ đáp án của cả nhóm (${groupAnsweredCount}/${groupedContents.length} câu) để mở bản dịch.`
                                    : "Bản dịch sẽ hiện sau khi phản hồi học tập được mở."}
                                </p>
                              )}
                            </div>
                          </details>
                        </div>
                      )}
                  </div>
                }
                right={
                  <div className="relative space-y-5">
                      {session.mode === "practice" && currentRef && (
                        <ToeicAnnotatorOverlay
                          surfaceId="right"
                          testId={session.testId}
                          questionId={currentRef.questionId}
                          questionIds={groupedContents.map((item) => item.ref.questionId)}
                          annotations={annotations}
                          visible={annotationsVisible}
                          tool={annotationMode}
                          color={annotationColor}
                          strokeWidth={annotationStrokeWidth}
                          onCreated={handleAnnotationCreated}
                          onDeleted={handleAnnotationDeleted}
                          onError={setAnnotationError}
                        />
                      )}
                      {session.mode === "practice" && <div className="flex justify-end">
                        <button type="button" role="switch" aria-checked={immediate} onClick={() => setImmediate(value => !value)}
                          className="toeic-pressable inline-flex items-center gap-2 rounded-lg border border-pink-200 bg-white px-3 py-1.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]">
                          Hiện đáp án ngay
                          <span aria-hidden="true" className={`relative flex h-4 w-8 items-center rounded-full px-0.5 transition-colors duration-200 ${immediate ? "bg-pink-500" : "bg-slate-400"}`}>
                            <span className={`size-3 rounded-full bg-white shadow-xs transition-transform duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] ${immediate ? "translate-x-4" : "translate-x-0"}`} />
                          </span>
                        </button>
                      </div>}
                      {groupedContents.length === 1 && (
                        <div className="flex items-center justify-between gap-2">
                          <strong>{currentContent.question.questionNumber}.</strong>
                          <button
                            type="button"
                            onClick={toggleFlag}
                            disabled={!canMutate}
                            aria-pressed={currentAnswer.isFlagged}
                            className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50 ${
                              currentAnswer.isFlagged
                                ? "border-amber-300 bg-amber-50 text-amber-800"
                                : "border-slate-200 bg-white text-[#493B42]"
                            }`}
                            aria-label={
                              currentAnswer.isFlagged
                                ? "Bỏ đánh dấu câu hỏi"
                                : "Đánh dấu câu hỏi"
                            }
                          >
                            <Flag
                              className={`h-4 w-4 ${currentAnswer.isFlagged ? "fill-amber-400" : ""}`}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      )}
                      {optionListening && exercisePanel}
                      {revealChoices && listeningContent.error && <p role="alert">{String(listeningContent.error)}</p>}
                      {groupedContents.length === 1 && !compactListeningChoices && (!optionListening || currentPart === 2) && (
                        <h2
                          className="relative text-lg font-extrabold leading-8 text-[#493B42] sm:text-xl"
                          data-toeic-text-target="question"
                          data-toeic-text-target-id={currentContent.question.id}
                          data-toeic-anchor-id={makeStemAnchorId(currentContent.question.id)}
                        >
                          <ToeicAnnotatedText
                            text={
                              currentContent.question.questionText ||
                              "Hãy chọn đáp án phù hợp."
                            }
                            annotations={currentAnnotations.filter(
                              (annotation) =>
                                annotation.questionId ===
                                  currentContent.question.id &&
                                annotation.documentIndex === null &&
                                !annotation.comment?.startsWith("option:"),
                            )}
                          />
                        </h2>
                      )}
                      {groupedContents.length > 1 ? (
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded-full border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-1 text-xs font-extrabold text-[#9D174D]">
                                Nhóm câu{" "}
                                {groupedContents[0]?.question.questionNumber}–
                                {
                                  groupedContents[groupedContents.length - 1]
                                    ?.question.questionNumber
                                }
                              </span>
                              <span className="text-xs font-semibold text-[#7A5969]">
                                ({groupedContents.length} câu hỏi)
                              </span>
                            </div>
                            {session.mode === "practice" && immediate && !allGroupQuestionsAnswered && (
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 tabular-nums">
                                Đã chọn {groupAnsweredCount}/{groupedContents.length} · Chọn đủ để xem đáp án
                              </span>
                            )}
                          </div>
                          {groupedContents.map((item) => {
                            const itemAnswer = answers[item.ref.questionId] ?? emptyAnswer();
                            return (
                            <article
                              key={item.ref.questionId}
                              data-toeic-question-card={item.question.questionNumber}
                              className={`rounded-2xl border bg-white p-4 transition-shadow ${item.ref.questionId === currentRef?.questionId ? "border-[#F9A8D4] shadow-[0_0_0_2px_rgba(244,114,182,0.18)]" : "border-[#FCE7F3]"}`}
                            >
                              <div className="mb-3 flex items-start justify-between gap-2">
                                <h3
                                  className="relative text-base font-extrabold leading-7 text-[#493B42]"
                                  data-toeic-text-target="question"
                                  data-toeic-text-target-id={item.question.id}
                                  data-toeic-anchor-id={makeStemAnchorId(item.question.id)}
                                >
                                  {item.question.questionNumber}.{" "}
                                  <ToeicAnnotatedText
                                    text={
                                      item.question.questionText ||
                                      "Hãy chọn đáp án phù hợp."
                                    }
                                    annotations={
                                      annotationsVisible
                                        ? annotations.filter(
                                            (annotation) =>
                                              annotation.questionId ===
                                                item.question.id &&
                                              annotation.documentIndex === null &&
                                              !annotation.comment?.startsWith("option:"),
                                          )
                                        : []
                                    }
                                  />
                                </h3>
                                <button
                                  type="button"
                                  onClick={() => toggleFlagForQuestion(item.ref.questionId)}
                                  disabled={!canMutate}
                                  aria-pressed={itemAnswer.isFlagged}
                                  className={`inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50 ${
                                    itemAnswer.isFlagged
                                      ? "border-amber-300 bg-amber-50 text-amber-800"
                                      : "border-slate-200 bg-white text-[#493B42]"
                                  }`}
                                  aria-label={
                                    itemAnswer.isFlagged
                                      ? `Bỏ đánh dấu câu ${item.question.questionNumber}`
                                      : `Đánh dấu câu ${item.question.questionNumber}`
                                  }
                                >
                                  <Flag
                                    className={`h-4 w-4 ${itemAnswer.isFlagged ? "fill-amber-400" : ""}`}
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                              <AnswerOptions
                                question={item}
                                answer={itemAnswer}
                                disabled={!canMutate || (immediate && canRevealGroupFeedback && Boolean(practiceFeedbackByQuestion[item.ref.questionId]))}
                                compact={false}
                                grade={canRevealGroupFeedback && !practiceFeedbackErrors[item.ref.questionId] ? grade : undefined}
                                feedback={immediate && canRevealGroupFeedback ? practiceFeedbackByQuestion[item.ref.questionId] : null}
                                annotations={annotationsVisible ? annotations : []}
                                annotatingText={annotationMode === "highlight" || annotationMode === "underline"}
                                eliminated={eliminatedByQuestion[item.ref.questionId] ?? []}
                                onToggleEliminate={(opt) => toggleEliminateOption(item.ref.questionId, opt)}
                                onSelect={(option) => {
                                  const nextIndex = session.questions.findIndex(
                                    (question) =>
                                      question.questionId ===
                                      item.ref.questionId,
                                  );
                                  if (nextIndex >= 0 && (session.mode === "practice" || !isListening))
                                    requestToeicNavigation({
                                      action: "group-question",
                                      targetIndex: nextIndex,
                                    });
                                  updateAnswerForQuestion(
                                    item.ref.questionId,
                                    option,
                                  );
                                }}
                              />
                              {session.mode === "practice" && immediate && canRevealGroupFeedback && (
                                  <ToeicPracticeFeedbackPanel
                                    feedback={practiceFeedbackByQuestion[item.ref.questionId] ?? null}
                                    loading={false}
                                    error={practiceFeedbackErrors[item.ref.questionId] ?? null}
                                    onRetry={() => clearPracticeFeedback(item.ref.questionId)}
                                    onReset={() => retryQuestion(item.ref.questionId)}
                                    onSaveVocabulary={setVocabularyToSave}
                                    onSaveAllVocabulary={(items) => void handleSaveAllVocabulary(items)}
                                    savedWords={savedVocabWords}
                                    savingAllVocabulary={savingAllVocabulary}
                                    showTranscript={
                                      !showLearningContentBesidePassage
                                    }
                                    showTranslation={
                                      !showLearningContentBesidePassage
                                    }
                                    showVocabulary={false}
                                  />
                                )}
                            </article>
                          );})}
                          {session.mode === "practice" && (
                            <>
                              {immediate && groupVocabulary && (
                                <ToeicLearningContentPanel
                                  explanationEn={null}
                                  explanationVi={null}
                                  aiExplanation={null}
                                  transcript={null}
                                  translation={null}
                                  vocabulary={groupVocabulary}
                                  onSaveVocabulary={setVocabularyToSave}
                                  onSaveAllVocabulary={(items) => void handleSaveAllVocabulary(items)}
                                  savedWords={savedVocabWords}
                                  savingAllVocabulary={savingAllVocabulary}
                                />
                              )}
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-[#FBCFE8] bg-white p-4 shadow-[0_2px_12px_rgba(236,72,153,0.08)]">
                          <AnswerOptions
                            question={currentContent}
                            answer={currentAnswer}
                            disabled={
                              !canMutate || Boolean(activePracticeFeedback)
                            }
                            grade={activePracticeFeedbackError ? undefined : grade}
                            compact={compactListeningChoices}
                            listeningRows={revealChoices ? listeningContent.rows : undefined}
                            feedback={activePracticeFeedback}
                            annotations={currentAnnotations}
                            annotatingText={annotationMode === "highlight" || annotationMode === "underline"}
                            eliminated={currentRef ? (eliminatedByQuestion[currentRef.questionId] ?? []) : []}
                            onToggleEliminate={currentRef ? (opt) => toggleEliminateOption(currentRef.questionId, opt) : undefined}
                            onSelect={updateAnswer}
                          />
                        </div>
                      )}
                      {revealChoices && listeningContent.rows.some(row => row.translation) && (
                        <details open className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-emerald-50/45 text-sm">
                          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-xs font-extrabold text-emerald-800 marker:content-none sm:text-sm">
                            <span>Dịch nghĩa câu hỏi</span>
                          </summary>
                          <div className="space-y-2 border-t border-emerald-200/60 bg-white/85 px-4 py-3">
                            {listeningContent.rows.map((row, index) => row.translation && (
                              <p
                                key={index}
                                lang="vi"
                                className={`rounded-lg px-2.5 py-1.5 ${
                                  row.label === activePracticeFeedback?.correctAnswer
                                    ? "border border-emerald-200 bg-emerald-50 font-bold text-emerald-800"
                                    : "text-[#493B42]"
                                }`}
                              >
                                {row.label && `(${row.label}) `}{row.translation}
                              </p>
                            ))}
                          </div>
                        </details>
                      )}
                      {session.mode === "practice" && immediate && groupedContents.length === 1 && currentRef && (
                        <ToeicPracticeFeedbackPanel
                          feedback={activePracticeFeedback}
                          loading={false}
                          error={activePracticeFeedbackError}
                          onRetry={() => clearPracticeFeedback(currentRef.questionId)}
                          onReset={() => retryQuestion(currentRef.questionId)}
                          onSaveVocabulary={setVocabularyToSave}
                          onSaveAllVocabulary={(items) => void handleSaveAllVocabulary(items)}
                          savedWords={savedVocabWords}
                          savingAllVocabulary={savingAllVocabulary}
                          showTranscript={!showLearningContentBesidePassage && !optionListening}
                          showTranslation={!showLearningContentBesidePassage && !optionListening}
                        />
                      )}
                    </div>
                  }
              />
            )}
          </div>
          <div hidden={session.mode === "exam" && currentPart !== null && currentPart >= 5} className="fixed inset-x-0 bottom-0 z-30 flex min-h-16 items-center justify-between gap-3 border-t border-[#FCE7F3] bg-white/95 px-4 py-2 shadow-[0_-6px_18px_rgba(236,72,153,0.06)] backdrop-blur sm:px-6">
            {session.mode === "practice" && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBasketOpen(true)}
                  className="toeic-pressable inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-[#FFF9FB] px-3 text-xs font-bold text-[#9D174D] transition-colors hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
                >
                  <ShoppingBasket className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                  <span>Giỏ từ</span>
                </button>
                <ToeicPracticeDictionary test={currentPayload?.test} testId={session.testId} enabledForSelection={annotationMode === "select" && !exitOpen && !submitOpen} />
                <ToeicShortcutsPopover mode={session.mode} isListening={Boolean(isListening)} placement="top" align="start" />
              </div>
            )}
            {session.mode === "practice" && autosave.status === "error" && <AutosaveIndicator status={autosave.status} pendingCount={autosave.pendingCount} onRetry={() => void autosave.retry()} />}
            {session.mode === "exam" && currentPart !== null && currentPart <= 4 ? (
              <p className="text-sm font-semibold text-slate-700" role="status">Part {currentPart} · Hết đoạn nghe, bài thi sẽ tự chuyển tiếp.</p>
            ) : (
              session.mode === "practice" && navigationControls
            )}
          </div>
        </section>
        {paletteOpen && <ToeicQuestionDrawer session={session} answers={answers} feedback={practiceFeedbackByQuestion}
          reveal={immediate} currentIndex={currentIndex} initialFilter={paletteFilter}
          onClose={() => { setPaletteOpen(false); setPaletteFilter(null); }}
          onSelect={async index => {
            if (await requestToeicNavigation({ action: "palette-jump", targetIndex: index })) {
              setPaletteOpen(false);
              setPaletteFilter(null);
            }
          }}>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => { setPaletteOpen(false); setPaletteFilter(null); openSubmit(); }}
              disabled={!canSubmit || submitBusy}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F472B6] text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Nộp bài
            </button>
            <button
              type="button"
              onClick={() => { setPaletteOpen(false); setPaletteFilter(null); setAbandonOpen(true); }}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#FBCFE8] text-sm font-bold text-[#9D174D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" /> Bỏ bài
            </button>
            {notice && (
              <p
                className="mt-3 rounded-xl bg-[#FFF1F2] p-3 text-xs text-[#9D174D]"
                role="alert"
              >
                {notice}
              </p>
            )}
          </div>
        </ToeicQuestionDrawer>}
        {currentContent && (
          <ToeicNotesDrawer
            open={notesPanelOpen}
            testId={session.testId}
            questionId={currentContent.question.id}
            testName={currentPayload?.test.name}
            part={currentPart}
            questionNumber={currentContent.question.questionNumber}
            noteScope={noteScope}
            onNoteScopeChange={setNoteScope}
            onClose={() => setNotesPanelOpen(false)}
          />
        )}
        <ToeicVocabularyBasketDrawer
          open={basketOpen}
          testId={session.testId}
          onClose={() => setBasketOpen(false)}
        />
      </div>
      <ToeicAbandonDialog
        intent="exit"
        open={exitOpen}
        busy={exitBusy}
        isExam={session?.mode === "exam"}
        errorMessage={exitError}
        onCancel={() => { if (!exitLockRef.current) setExitOpen(false); }}
        onConfirm={() => void exit()}
      />
      <ToeicAbandonDialog
        open={abandonOpen}
        busy={abandonBusy}
        onCancel={() => setAbandonOpen(false)}
        onConfirm={() => void abandon()}
      />
      <ToeicSubmitDialog
        open={submitOpen}
        busy={submitBusy}
        answered={
          Object.values(answers).filter(
            (answer) => answer.selectedAnswer !== null,
          ).length
        }
        unanswered={Math.max(
          0,
          session.totalQuestions -
            Object.values(answers).filter(
              (answer) => answer.selectedAnswer !== null,
            ).length,
        )}
        flagged={
          Object.values(answers).filter((answer) => answer.isFlagged).length
        }
        remainingLabel={formatToeicTime(
          submitOpen && session.deadlineAt && session.status === "in_progress"
            ? getRemainingToeicSeconds(session, Date.now(), serverOffset)
            : session.remainingSeconds,
        )}
        errorMessage={submitError}
        onRetry={() => void retrySubmitAutosave()}
        onReviewUnanswered={() => {
          setSubmitOpen(false);
          setPaletteFilter("unanswered");
          setPaletteOpen(true);
        }}
        onReviewFlagged={() => {
          setSubmitOpen(false);
          setPaletteFilter("flagged");
          setPaletteOpen(true);
        }}
        onCancel={() => {
          if (!submitBusy) setSubmitOpen(false);
        }}
        onConfirm={() => void submit()}
      />
      <ToeicVocabularySaveDialog
        testId={session.testId}
        item={vocabularyToSave}
        open={vocabularyToSave !== null}
        onClose={() => setVocabularyToSave(null)}
      />
    </main>
  );
}
