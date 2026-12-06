"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { ToeicNotesPanel } from "../ToeicLearningToolsPanel";

export function ToeicNotesDrawer({
  open,
  testId,
  questionId,
  noteScope,
  onNoteScopeChange,
  onClose,
}: {
  open: boolean;
  testId: string;
  questionId: string;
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
        className="toeic-drawer-right fixed inset-y-0 right-0 z-50 flex w-[min(380px,100vw)] flex-col overflow-hidden border-l border-[#FBCFE8] bg-white shadow-[0_12px_36px_rgba(15,23,42,0.18)]"
        aria-label="Sổ tay bài thi"
      >
        <header className="flex items-center justify-between border-b border-[#FCE7F3] px-4 py-3">
          <h2 className="text-sm font-extrabold text-[#493B42]">
            Sổ Tay &amp; Từ Vựng Bài Thi
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-pink-900/75 hover:bg-pink-50 hover:text-pink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
            aria-label="Đóng sổ tay"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <div className="grid grid-cols-2 gap-1 border-b border-[#FCE7F3] bg-slate-50 p-1">
          {(["question", "test"] as const).map((scope) => (
            <button
              key={scope}
              type="button"
              aria-pressed={noteScope === scope}
              className={`rounded-lg px-2 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                noteScope === scope
                  ? "bg-amber-700 text-white"
                  : "text-amber-950/80 hover:bg-amber-50"
              }`}
              onClick={() => onNoteScopeChange(scope)}
            >
              {scope === "question" ? "Ghi chú câu hỏi" : "Ghi chú cả đề"}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <ToeicNotesPanel
            key={noteScope === "question" ? questionId : testId}
            testId={testId}
            questionId={noteScope === "question" ? questionId : null}
          />
        </div>
      </aside>
    </>
  );
}
