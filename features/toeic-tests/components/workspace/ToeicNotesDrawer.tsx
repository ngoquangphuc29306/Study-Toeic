"use client";

import { useEffect, useRef } from "react";
import { NotebookPen, X } from "lucide-react";
import { ToeicNotesPanel } from "../ToeicLearningToolsPanel";

export function ToeicNotesDrawer({
  open,
  testId,
  questionId,
  testName,
  part,
  questionNumber,
  noteScope,
  onNoteScopeChange,
  onClose,
}: {
  open: boolean;
  testId: string;
  questionId: string;
  testName?: string | null;
  part?: number | null;
  questionNumber?: number | null;
  noteScope: "question" | "test";
  onNoteScopeChange: (scope: "question" | "test") => void;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (
        document.querySelector(
          '[aria-modal="true"]:not([data-toeic-notes-drawer]), dialog[open]',
        )
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (!document.querySelector('dialog[open], [aria-modal="true"]')) {
        previousFocusRef.current?.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const contextLabel =
    noteScope === "question"
      ? [
          testName || "Bài thi TOEIC",
          part ? `Part ${part}` : null,
          questionNumber ? `Q${questionNumber}` : null,
        ]
          .filter(Boolean)
          .join(" — ")
      : `${testName || "Bài thi TOEIC"} — Ghi chú cả đề`;

  return (
    <>
      <div
        data-toeic-notes-backdrop
        aria-hidden="true"
        onClick={onClose}
        className="toeic-backdrop fixed inset-0 z-40 bg-slate-950/25"
      />
      <aside
        role="dialog"
        aria-modal="true"
        data-toeic-notes-drawer="true"
        className="toeic-drawer-right fixed inset-y-0 right-0 z-50 flex w-[min(390px,100vw)] flex-col overflow-hidden border-l border-[#FBCFE8] bg-white shadow-[0_12px_36px_rgba(15,23,42,0.18)]"
        aria-label="Sổ tay bài thi"
      >
        <header className="flex items-center justify-between gap-2 border-b border-[#FCE7F3] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-pink-600">
              <NotebookPen className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="truncate text-sm font-extrabold text-[#493B42]">
              Ghi chú
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-pink-100 bg-[#FFF8FA] p-0.5">
              {(["question", "test"] as const).map((scope) => (
                <button
                  key={scope}
                  type="button"
                  aria-pressed={noteScope === scope}
                  className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                    noteScope === scope
                      ? "bg-amber-700 text-white"
                      : "text-amber-950/80 hover:bg-amber-50"
                  }`}
                  onClick={() => onNoteScopeChange(scope)}
                >
                  {scope === "question" ? "Câu hỏi" : "Cả đề"}
                </button>
              ))}
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg text-pink-900/75 hover:bg-pink-50 hover:text-pink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
              aria-label="Đóng sổ tay"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="border-b border-[#FCE7F3] bg-[#FFFCFD] px-4 py-2 text-xs font-semibold text-pink-900/75">
          {contextLabel}
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
          <ToeicNotesPanel
            key={noteScope === "question" ? questionId : testId}
            testId={testId}
            questionId={noteScope === "question" ? questionId : null}
            compactHeader
          />
        </div>
      </aside>
    </>
  );
}
