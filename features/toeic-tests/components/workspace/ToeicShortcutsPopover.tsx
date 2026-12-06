"use client";

import { useEffect, useRef, useState } from "react";
import { Keyboard, X } from "lucide-react";
import type { ToeicTestMode } from "../../types";

type ShortcutRow = { keys: string; label: string };

export function ToeicShortcutsPopover({
  mode,
  isListening,
  placement = "top",
  align = "end",
}: {
  mode: ToeicTestMode;
  isListening: boolean;
  placement?: "top" | "bottom";
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open]);

  const rows: ShortcutRow[] = [{ keys: "1–4 / A–D", label: "Chọn đáp án" }];
  if (!(mode === "exam" && isListening)) {
    rows.push({ keys: "← / →", label: "Câu trước / Câu tiếp" });
  }
  rows.push({ keys: "F", label: "Đánh dấu câu hỏi" });

  if (mode === "practice" && isListening) {
    rows.push(
      { keys: "Space", label: "Phát / Tạm dừng audio" },
      { keys: "[ / ]", label: "Tua lùi / Tua tới 5 giây" },
      { keys: "0", label: "Nghe lại từ đầu" },
    );
  }
  if (mode === "practice") {
    rows.push(
      { keys: "Ctrl/Cmd + Z", label: "Hoàn tác đánh dấu" },
      { keys: "V", label: "Ẩn / Hiện đánh dấu" },
    );
  }

  const closeAndFocusTrigger = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Phím tắt"
        title="Xem bảng phím tắt"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-pink-200 bg-white px-2.5 text-xs font-bold text-pink-900 hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
      >
        <Keyboard className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Phím tắt</span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Danh sách phím tắt"
          className={`toeic-popover fixed inset-x-4 z-50 mx-auto w-auto max-w-xs rounded-2xl border border-pink-200 bg-white p-4 text-left shadow-xl sm:absolute sm:inset-x-auto sm:mx-0 sm:w-72 ${
            placement === "top"
              ? "bottom-20 sm:bottom-12"
              : "top-20 sm:top-12"
          } ${
            align === "start"
              ? placement === "top"
                ? "sm:left-0 sm:origin-bottom-left"
                : "sm:left-0 sm:origin-top-left"
              : placement === "top"
                ? "sm:right-0 sm:origin-bottom-right"
                : "sm:right-0 sm:origin-top-right"
          }`}
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-pink-100 pb-2">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.12em] text-pink-800">
              Phím tắt nhanh
            </h2>
            <button
              type="button"
              onClick={closeAndFocusTrigger}
              aria-label="Đóng bảng phím tắt"
              className="grid size-7 place-items-center rounded-lg text-pink-900/75 hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <dl className="space-y-2 text-xs">
            {rows.map((row) => (
              <div key={row.keys} className="flex items-center justify-between gap-3">
                <dt className="text-[#493B42]">{row.label}</dt>
                <dd>
                  <kbd className="rounded-md border border-pink-200 bg-pink-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-pink-900">
                    {row.keys}
                  </kbd>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
