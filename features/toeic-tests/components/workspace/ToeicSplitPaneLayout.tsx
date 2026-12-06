"use client";

import { useCallback, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const DEFAULT_RATIO = 55;
const MIN_RATIO = 32;
const MAX_RATIO = 68;
const KEYBOARD_STEP = 3;
const DEFAULT_STORAGE_KEY = "toeic.workspace.splitRatio";
const SPLIT_RATIO_EVENT = "toeic-split-ratio-change";

function clampRatio(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_RATIO;
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, Math.round(value)));
}

function readStoredRatio(storageKey: string) {
  if (typeof window === "undefined") return DEFAULT_RATIO;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw || !raw.trim()) return DEFAULT_RATIO;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampRatio(parsed) : DEFAULT_RATIO;
  } catch {
    return DEFAULT_RATIO;
  }
}

function persistRatio(storageKey: string, ratio: number) {
  try {
    window.localStorage.setItem(storageKey, String(ratio));
    window.dispatchEvent(new Event(SPLIT_RATIO_EVENT));
  } catch {
    // Storage may be unavailable in private browsing mode.
  }
}

function subscribeRatio(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SPLIT_RATIO_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SPLIT_RATIO_EVENT, callback);
  };
}

export function ToeicSplitPaneLayout({
  hasLeftContent,
  left,
  right,
  desktopHeightClass,
  storageKey = DEFAULT_STORAGE_KEY,
}: {
  hasLeftContent: boolean;
  left: ReactNode;
  right: ReactNode;
  desktopHeightClass: string;
  storageKey?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const storedRatio = useSyncExternalStore(
    subscribeRatio,
    () => readStoredRatio(storageKey),
    () => DEFAULT_RATIO,
  );
  const ratio = dragRatio ?? storedRatio;

  const commitRatio = useCallback(
    (next: number) => {
      const clamped = clampRatio(next);
      setDragRatio(null);
      persistRatio(storageKey, clamped);
    },
    [storageKey],
  );

  if (!hasLeftContent) {
    return (
      <div className="mx-auto w-full max-w-3xl bg-[#FFF7FA] p-4 sm:p-7">
        {right}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`flex flex-col overflow-hidden bg-white lg:flex-row ${desktopHeightClass}`}
    >
      <section
        style={{ ["--toeic-left-pane" as string]: `${ratio}%` }}
        className="min-w-0 border-b border-pink-100 bg-[#FFFCFD] p-5 sm:p-7 lg:w-[var(--toeic-left-pane)] lg:shrink-0 lg:overflow-y-auto lg:border-b-0"
      >
        {left}
      </section>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label="Điều chỉnh độ rộng khung đoạn đọc"
        aria-valuemin={MIN_RATIO}
        aria-valuemax={MAX_RATIO}
        aria-valuenow={ratio}
        title="Kéo để chỉnh tỉ lệ, bấm đúp để đặt lại 55/45"
        onDoubleClick={() => commitRatio(DEFAULT_RATIO)}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.focus();
          draggingRef.current = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!draggingRef.current || !containerRef.current) return;
          const rect = containerRef.current.getBoundingClientRect();
          if (rect.width <= 0) return;
          const nextPercent = ((event.clientX - rect.left) / rect.width) * 100;
          setDragRatio(clampRatio(nextPercent));
        }}
        onPointerUp={() => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          if (dragRatio !== null) commitRatio(dragRatio);
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
          setDragRatio(null);
        }}
        onLostPointerCapture={() => {
          draggingRef.current = false;
          setDragRatio(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            commitRatio(ratio - KEYBOARD_STEP);
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            commitRatio(ratio + KEYBOARD_STEP);
          } else if (event.key === "Home") {
            event.preventDefault();
            commitRatio(MIN_RATIO);
          } else if (event.key === "End") {
            event.preventDefault();
            commitRatio(MAX_RATIO);
          }
        }}
        className="group hidden w-2 shrink-0 cursor-col-resize select-none items-center justify-center bg-pink-50/70 transition-colors hover:bg-pink-100 focus-visible:bg-pink-200 focus-visible:outline-none lg:flex"
      >
        <span
          aria-hidden="true"
          className="h-10 w-1 rounded-full bg-pink-200 transition-colors group-hover:bg-pink-400 group-focus-visible:bg-pink-500"
        />
      </div>
      <section className="min-w-0 flex-1 bg-[#FFF7FA] p-4 sm:p-7 lg:overflow-y-auto">
        {right}
      </section>
    </div>
  );
}
