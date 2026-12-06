"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { ToeicAttemptSession, ToeicAttemptAnswerState } from "../attemptContracts";
import type { ToeicPracticeFeedback } from "../learningContracts";

const partNames = ["Photographs", "Question-Response", "Conversations", "Talks", "Incomplete Sentences", "Text Completion", "Reading Comprehension"];
const styles = {
  current: "border-pink-600 bg-pink-600 text-white",
  correct: "border-emerald-400 bg-emerald-100 text-emerald-800",
  incorrect: "border-red-400 bg-red-100 text-red-800",
  unanswered: "border-[#FCE7F3] bg-white text-[#493B42]",
  flagged: "border-amber-400 bg-amber-100 text-amber-900",
  answered: "border-pink-300 bg-pink-100 text-pink-900",
};
const labels = { current: "Đang xem", correct: "Đúng", incorrect: "Sai", unanswered: "Chưa làm", flagged: "Đánh dấu", answered: "Đã trả lời" };
type Status = keyof typeof styles;

export function ToeicQuestionDrawer({ session, answers, feedback, reveal, currentIndex, onSelect, onClose, children }: {
  session: ToeicAttemptSession;
  answers: Record<string, Pick<ToeicAttemptAnswerState, "selectedAnswer" | "isFlagged">>;
  feedback: Record<string, ToeicPracticeFeedback>;
  reveal: boolean;
  currentIndex: number;
  onSelect: (index: number) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState<Status | null>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    node.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "nearest" });
    return () => node.close();
  }, []);

  const graded = session.mode === "practice" && reveal;
  const items = session.questions.flatMap((q, index) => {
    if (session.mode === "exam" && q.part < 5) return [];
    const answer = answers[q.questionId];
    const result = graded && feedback[q.questionId];
    const status = !answer?.selectedAnswer ? "unanswered" :
      result && result.selectedAnswer === answer.selectedAnswer ? (result.isCorrect ? "correct" : "incorrect") : "answered";
    return [{ ...q, index, status, current: index === currentIndex, flagged: Boolean(answer?.isFlagged) }] as const;
  });
  const totals: Status[] = graded ? ["correct", "incorrect", "unanswered"] : ["answered", "unanswered"];
  if (graded && items.some(item => item.status === "answered")) totals.push("answered");
  const legend: Status[] = ["current", ...totals, "flagged"];
  return (
    <dialog ref={dialog} aria-modal="true" aria-labelledby="toeic-question-list" onCancel={onClose}
      onClick={event => { if (event.target === dialog.current && event.clientX < dialog.current.getBoundingClientRect().left) onClose(); }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-72 max-w-full overflow-hidden border-0 border-l border-[#FBCFE8] bg-[#FFFCFD] p-0 text-[#493B42] shadow-xl backdrop:bg-slate-950/50">
      <div className="flex h-full flex-col">
        <header className="flex min-h-[54px] shrink-0 items-center justify-between bg-[#FFF1F2] px-4 text-[#9D174D] border-b border-[#FBCFE8]">
          <h2 id="toeic-question-list" className="text-base font-bold">Danh sách câu hỏi</h2>
          <button autoFocus aria-label="Đóng bảng câu hỏi" onClick={onClose} className="grid size-8 place-items-center rounded hover:bg-pink-100"><X size={15} /></button>
        </header>
        <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 px-3.5 py-2 text-xs font-semibold" aria-label="Thống kê câu hỏi">
          {totals.map(status => <span key={status} className="inline-flex items-center gap-1"><i aria-hidden="true" className={`size-3.5 rounded-sm border ${styles[status]}`} />{items.filter(q => q.status === status).length} {labels[status]}</span>)}
        </div>
        <div className="flex shrink-0 flex-wrap gap-x-2.5 gap-y-2 border-y border-[#FCE7F3] bg-[#FFF7FA] px-3 py-2.5">
          {legend.map(status => <button key={status} type="button" aria-pressed={filter === status} onClick={() => setFilter(filter === status ? null : status)}
            className="inline-flex items-center gap-1.5 rounded text-[11px] font-semibold aria-pressed:underline"><i aria-hidden="true" className={`size-5 rounded-sm border ${styles[status]}`} />{labels[status]}</button>)}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3.5 py-4 [scrollbar-width:thin]">
          {partNames.map((name, i) => {
            const group = items.filter(q => q.part === i + 1);
            const visible = group.filter(q => filter === "flagged" ? q.flagged : filter === "current" ? q.current : !filter || q.status === filter);
            if (!visible.length) return null;
            return <section key={name}>
              <h3 className="mb-1.5 text-[13px] font-bold">Part {i + 1} - {name} ({group.length} câu)</h3>
              <div className="grid grid-cols-6 justify-items-start gap-y-1.5">
                {visible.map(q => <button key={q.questionId} type="button" onClick={() => onSelect(q.index)}
                  aria-label={`Câu ${q.position + 1}, ${labels[q.status]}${q.flagged ? ", đánh dấu" : ""}`} aria-current={q.current ? "step" : undefined}
                  className={`size-8 rounded-sm border text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-700 ${styles[q.current ? "current" : q.status]} ${q.flagged ? "ring-2 ring-amber-400" : ""}`}>{q.position + 1}</button>)}
              </div>
            </section>;
          })}
          {children}
        </div>
      </div>
    </dialog>
  );
}
