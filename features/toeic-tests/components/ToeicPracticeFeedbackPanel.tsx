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
        className="mt-3 flex items-center gap-2 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-3.5 text-sm text-[#6D5561]"
        role="status"
        aria-live="polite"
      >
        <LoaderCircle
          className="h-4 w-4 animate-spin text-[#EC4899]"
          aria-hidden="true"
        />{" "}
        Đang kiểm tra đáp án…
      </div>
    );
  if (error)
    return (
      <div
        className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
        role="alert"
      >
        <p className="font-bold">Không thể tải phản hồi cho câu này.</p>
        <p className="mt-1">{error.message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2.5 inline-flex min-h-9 items-center gap-2 rounded-xl bg-white px-3 text-xs font-bold text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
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
            ? "border-emerald-200 bg-emerald-50/70"
            : "border-rose-200 bg-rose-50/70"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            {feedback.isCorrect ? (
              <CheckCircle2
                className="h-5 w-5 text-emerald-600"
                aria-hidden="true"
              />
            ) : (
              <XCircle className="h-5 w-5 text-rose-600" aria-hidden="true" />
            )}
            <p
              className={`text-sm font-black sm:text-base ${
                feedback.isCorrect ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {feedback.isCorrect ? "Chính xác" : "Chưa chính xác"}
            </p>
          </div>
          <dl className="flex flex-wrap items-center gap-1.5 text-xs">
            <div
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 ${
                feedback.isCorrect
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              <dt className="font-semibold opacity-80">Bạn chọn</dt>
              <dd className="font-black">({feedback.selectedAnswer})</dd>
            </div>
            {!feedback.isCorrect && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                <dt className="font-semibold opacity-80">Đáp án đúng</dt>
                <dd className="font-black">({feedback.correctAnswer})</dd>
              </div>
            )}
          </dl>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="toeic-pressable inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-2.5 text-xs font-bold text-[#9D174D] transition-colors hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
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
