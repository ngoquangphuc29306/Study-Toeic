"use client";

import { CheckCircle2, LoaderCircle, RefreshCcw, XCircle } from "lucide-react";
import type {
  ToeicLearningVocabularyItem,
  ToeicPracticeFeedback,
} from "../learningContracts";
import { ToeicLearningContentPanel } from "./ToeicLearningContentPanel";

export function ToeicPracticeFeedbackPanel({
  feedback,
  loading,
  error,
  onRetry,
  onReset,
  onSaveVocabulary,
  onSaveAllVocabulary,
  savedWords,
  savingAllVocabulary = false,
  showTranscript = true,
  showTranslation = true,
  showVocabulary = true,
}: {
  feedback: ToeicPracticeFeedback | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  onReset: () => void;
  onSaveVocabulary?: (item: ToeicLearningVocabularyItem) => void;
  onSaveAllVocabulary?: (items: ReadonlyArray<ToeicLearningVocabularyItem>) => void;
  savedWords?: ReadonlySet<string>;
  savingAllVocabulary?: boolean;
  /** Lets the workspace place authorized listening content beside the audio player. */
  showTranscript?: boolean;
  /** Lets the workspace place authorized listening content beside the audio player. */
  showTranslation?: boolean;
  /** Lets grouped Practice UI show one deduplicated vocabulary section after all feedback. */
  showVocabulary?: boolean;
}) {
  if (loading)
    return (
      <div
        className="mt-3 flex items-center gap-2 rounded-2xl border border-line bg-canvas-2 p-3.5 text-sm text-ink-2"
        role="status"
        aria-live="polite"
      >
        <LoaderCircle
          className="h-4 w-4 animate-spin text-accent-text"
          aria-hidden="true"
        />{" "}
        Đang kiểm tra đáp án…
      </div>
    );
  if (error)
    return (
      <div
        className="mt-3 rounded-2xl border border-rose-fg/30 bg-rose-bg p-3.5 text-sm text-rose-fg"
        role="alert"
      >
        <p className="font-bold">Không thể tải phản hồi cho câu này.</p>
        <p className="mt-1">{error.message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2.5 inline-flex min-h-9 items-center gap-2 rounded-xl bg-surface px-3 text-xs font-bold text-rose-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-fg"
        >
          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" /> Thử lại
        </button>
      </div>
    );
  if (!feedback) return null;

  return (
    <section
      className="toeic-feedback-enter mt-3.5 space-y-2.5"
      aria-label="Phản hồi đáp án"
      aria-live="polite"
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 ${
          feedback.isCorrect
            ? "border-ok-text/30 bg-ok-bg/70"
            : "border-rose-fg/30 bg-rose-bg/70"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            {feedback.isCorrect ? (
              <CheckCircle2
                className="h-5 w-5 text-ok-text"
                aria-hidden="true"
              />
            ) : (
              <XCircle className="h-5 w-5 text-rose-fg" aria-hidden="true" />
            )}
            <p
              className={`text-sm font-black sm:text-base ${
                feedback.isCorrect ? "text-ok-text" : "text-rose-fg"
              }`}
            >
              {feedback.isCorrect ? "Chính xác" : "Chưa chính xác"}
            </p>
          </div>
          <dl className="flex flex-wrap items-center gap-1.5 text-xs">
            <div
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 ${
                feedback.isCorrect
                  ? "border-ok-text/30 bg-ok-bg text-ok-text"
                  : "border-rose-fg/30 bg-rose-bg text-rose-fg"
              }`}
            >
              <dt className="font-semibold opacity-80">Bạn chọn</dt>
              <dd className="font-black">({feedback.selectedAnswer})</dd>
            </div>
            {!feedback.isCorrect && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-ok-text/30 bg-ok-bg px-2 py-0.5 text-ok-text">
                <dt className="font-semibold opacity-80">Đáp án đúng</dt>
                <dd className="font-black">({feedback.correctAnswer})</dd>
              </div>
            )}
          </dl>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="toeic-pressable inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-xs font-bold text-accent-text transition-colors hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" /> Làm lại
        </button>
      </div>
      <ToeicLearningContentPanel
        explanationEn={feedback.explanationEn}
        explanationVi={feedback.explanationVi}
        aiExplanation={feedback.aiExplanation}
        transcript={showTranscript ? feedback.transcript : null}
        translation={showTranslation ? feedback.translation : null}
        vocabulary={showVocabulary ? feedback.vocabulary : null}
        onSaveVocabulary={onSaveVocabulary}
        onSaveAllVocabulary={onSaveAllVocabulary}
        savedWords={savedWords}
        savingAllVocabulary={savingAllVocabulary}
      />
    </section>
  );
}
