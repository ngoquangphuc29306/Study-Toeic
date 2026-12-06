"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { ToeicAttemptSession, ToeicAttemptAnswerState } from "../attemptContracts";
import type { ToeicPracticeFeedback } from "../learningContracts";

const partNames = [
  "Photographs",
  "Question-Response",
  "Conversations",
  "Talks",
  "Incomplete Sentences",
  "Text Completion",
  "Reading Comprehension",
];
const styles = {
  current: "border-pink-600 bg-pink-600 text-white",
  correct: "border-emerald-400 bg-emerald-100 text-emerald-800",
  incorrect: "border-red-400 bg-red-100 text-red-800",
  unanswered: "border-[#FCE7F3] bg-white text-[#493B42]",
  flagged: "border-amber-400 bg-amber-100 text-amber-900",
  answered: "border-pink-300 bg-pink-100 text-pink-900",
};
const labels = {
  current: "Đang xem",
  correct: "Đúng",
  incorrect: "Sai",
  unanswered: "Chưa làm",
  flagged: "Đánh dấu",
  answered: "Đã trả lời",
};
export type ToeicQuestionDrawerFilter = keyof typeof styles;
type Status = ToeicQuestionDrawerFilter;

export function ToeicQuestionDrawer({
  session,
  answers,
  feedback,
  reveal,
  currentIndex,
  initialFilter = null,
  onSelect,
  onClose,
  children,
}: {
  session: ToeicAttemptSession;
  answers: Record<string, Pick<ToeicAttemptAnswerState, "selectedAnswer" | "isFlagged">>;
  feedback: Record<string, ToeicPracticeFeedback>;
  reveal: boolean;
  currentIndex: number;
  initialFilter?: ToeicQuestionDrawerFilter | null;
  onSelect: (index: number) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [filter, setFilter] = useState<Status | null>(initialFilter);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    closeButtonRef.current?.focus();
    node.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "nearest" });
    return () => node.close();
  }, []);

  const graded = session.mode === "practice" && reveal;
  const items = session.questions.flatMap((q, index) => {
    if (session.mode === "exam" && q.part < 5) return [];
    const answer = answers[q.questionId];
    const result = graded && feedback[q.questionId];
    const status = !answer?.selectedAnswer
      ? "unanswered"
      : result && result.selectedAnswer === answer.selectedAnswer
        ? result.isCorrect
          ? "correct"
          : "incorrect"
        : "answered";
    return [{ ...q, index, status, current: index === currentIndex, flagged: Boolean(answer?.isFlagged) }] as const;
  });

  const totals: Status[] = graded ? ["correct", "incorrect", "unanswered"] : ["answered", "unanswered"];
  if (graded && items.some((item) => item.status === "answered")) totals.push("answered");
  const legend: Status[] = ["current", ...totals, "flagged"];

  const countFor = (status: Status) =>
    status === "flagged"
      ? items.filter((q) => q.flagged).length
      : status === "current"
        ? items.filter((q) => q.current).length
        : items.filter((q) => q.status === status).length;

  const answeredTotal = items.filter((q) => q.status !== "unanswered").length;
  const progressPercent = items.length > 0 ? Math.round((answeredTotal / items.length) * 100) : 0;

  return (
    <dialog
      ref={dialog}
      aria-modal="true"
      aria-labelledby="toeic-question-list"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === dialog.current && event.clientX < dialog.current.getBoundingClientRect().left) {
          onClose();
        }
      }}
      className="toeic-drawer-right fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-80 max-w-full overflow-hidden border-0 border-l border-[#FBCFE8] bg-[#FFFCFD] p-0 text-[#493B42] shadow-xl backdrop:bg-slate-950/50"
    >
      <div className="flex h-full flex-col">
        <header className="shrink-0 border-b border-[#FBCFE8] bg-[#FFF1F2] px-4 py-3 text-[#9D174D]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="toeic-question-list" className="text-base font-extrabold">
                Danh sách câu hỏi
              </h2>
              <p className="text-[11px] font-semibold text-[#9D174D]/80 tabular-nums">
                Đã trả lời {answeredTotal}/{items.length} câu ({progressPercent}%)
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Đóng bảng câu hỏi"
              onClick={onClose}
              className="grid size-9 place-items-center rounded-lg hover:bg-pink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
            <div
              className="h-full origin-left bg-gradient-to-r from-[#EC4899] to-[#F472B6] transition-transform duration-300"
              style={{ transform: `scaleX(${items.length > 0 ? answeredTotal / items.length : 0})` }}
            />
          </div>
        </header>
        <div
          className="flex shrink-0 flex-wrap gap-1.5 border-b border-[#FCE7F3] bg-[#FFF7FA] px-3 py-2.5"
          aria-label="Lọc danh sách câu hỏi"
        >
          {legend.map((status) => {
            const active = filter === status;
            const count = countFor(status);
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(active ? null : status)}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                  active
                    ? "border-pink-600 bg-pink-600 text-white shadow-sm"
                    : "border-[#FCE7F3] bg-white text-[#493B42] hover:bg-pink-50"
                }`}
              >
                <i
                  aria-hidden="true"
                  className={`size-3 rounded-sm border ${active ? "border-white/60 bg-white/25" : styles[status]}`}
                />
                <span>{labels[status]}</span>
                <span className={`tabular-nums ${active ? "text-white/95" : "text-pink-900/70"}`}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3.5 py-4 [scrollbar-width:thin]">
          {items.some((q) =>
            filter === "flagged"
              ? q.flagged
              : filter === "current"
                ? q.current
                : !filter || q.status === filter,
          ) ? (
            partNames.map((name, i) => {
              const group = items.filter((q) => q.part === i + 1);
              const visible = group.filter((q) =>
                filter === "flagged"
                  ? q.flagged
                  : filter === "current"
                    ? q.current
                    : !filter || q.status === filter,
              );
              if (!visible.length) return null;
              const partAnswered = group.filter((q) => q.status !== "unanswered").length;
              return (
                <section key={name}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-[13px] font-bold text-[#493B42]">
                      Part {i + 1} - {name}
                    </h3>
                    <span className="rounded-md bg-[#FFF1F2] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#9D174D]">
                      {partAnswered}/{group.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 justify-items-start gap-2">
                    {visible.map((q) => (
                      <button
                        key={q.questionId}
                        type="button"
                        onClick={() => onSelect(q.index)}
                        aria-label={`Câu ${q.position + 1}, ${labels[q.status]}${q.flagged ? ", đánh dấu" : ""}`}
                        aria-current={q.current ? "step" : undefined}
                        className={`toeic-pressable h-10 w-10 rounded-lg border text-xs font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-700 ${styles[q.current ? "current" : q.status]} ${q.flagged ? "ring-2 ring-amber-400" : ""}`}
                      >
                        {q.position + 1}
                      </button>
                    ))}
                  </div>
                </section>
              );
            })
          ) : (
            <div className="rounded-2xl border border-[#FCE7F3] bg-white p-5 text-center" role="status">
              <p className="text-sm font-semibold text-[#493B42]">
                Không có câu hỏi nào khớp bộ lọc.
              </p>
              {filter && (
                <button
                  type="button"
                  onClick={() => setFilter(null)}
                  className="toeic-pressable mt-3 inline-flex min-h-9 items-center justify-center rounded-xl border border-pink-200 bg-pink-50 px-3 text-xs font-bold text-pink-800 hover:bg-pink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
                >
                  Xem tất cả
                </button>
              )}
            </div>
          )}
        </div>
        {children && (
          <footer
            data-toeic-drawer-footer
            className="shrink-0 border-t border-[#FCE7F3] bg-[#FFFCFD] p-3.5"
          >
            {children}
          </footer>
        )}
      </div>
    </dialog>
  );
}
