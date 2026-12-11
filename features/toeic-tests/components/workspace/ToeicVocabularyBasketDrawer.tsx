"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownAZ, BookmarkPlus, Clock3, GraduationCap, ShoppingBasket, X } from "lucide-react";
import type { ToeicLearningVocabularyItem } from "../../learningContracts";
import { listSavedToeicVocabulary } from "../../services/toeicVocabularyAdapter";
import { ToeicVocabularySaveDialog } from "../ToeicVocabularySaveDialog";

type SortMode = "recent" | "alpha";

export function ToeicVocabularyBasketDrawer({
  open,
  testId,
  onClose,
}: {
  open: boolean;
  testId: string;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  const [words, setWords] = useState<ToeicLearningVocabularyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [wordToSave, setWordToSave] = useState<ToeicLearningVocabularyItem | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (wordToSave) return;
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
  }, [open, wordToSave]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      void listSavedToeicVocabulary(testId)
        .then((values) => {
          if (active) setWords([...values]);
        })
        .catch((cause) => {
          if (active) setError(cause instanceof Error ? cause.message : "Không thể tải giỏ từ vựng.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [open, testId]);

  const sortedWords = useMemo(() => {
    if (sortMode === "alpha") {
      return [...words].sort((a, b) => a.word.localeCompare(b.word, "en"));
    }
    return words;
  }, [sortMode, words]);

  if (!open) return null;

  return (
    <>
      <div
        data-toeic-basket-backdrop
        aria-hidden="true"
        onClick={onClose}
        className="toeic-backdrop fixed inset-0 z-40 bg-slate-950/35"
      />
      <aside
        role="dialog"
        aria-modal="true"
        data-toeic-basket-drawer="true"
        aria-label="Giỏ từ vựng"
        className="toeic-drawer-right fixed inset-y-0 right-0 z-50 flex w-[min(400px,100vw)] flex-col overflow-hidden border-l border-line bg-surface shadow-2xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tint text-accent-text">
              <ShoppingBasket className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-ink">Giỏ từ vựng</h2>
              <p className="text-xs font-semibold text-ink/70 tabular-nums">
                {loading ? "Đang tải…" : `${words.length} từ trong đề`}
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng giỏ từ vựng"
            className="toeic-pressable inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink/75 hover:bg-tint hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex items-center gap-2 border-b border-line bg-canvas-2 px-5 py-2.5">
          <span className="text-xs font-semibold text-ink/75">Sắp xếp:</span>
          <button
            type="button"
            aria-pressed={sortMode === "recent"}
            onClick={() => setSortMode("recent")}
            className={`toeic-pressable inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              sortMode === "recent"
                ? "bg-accent text-on-accent shadow-xs"
                : "border border-line bg-surface text-ink hover:bg-tint"
            }`}
          >
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Mới nhất
          </button>
          <button
            type="button"
            aria-pressed={sortMode === "alpha"}
            onClick={() => setSortMode("alpha")}
            className={`toeic-pressable inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              sortMode === "alpha"
                ? "bg-accent text-on-accent shadow-xs"
                : "border border-line bg-surface text-ink hover:bg-tint"
            }`}
          >
            <ArrowDownAZ className="h-3.5 w-3.5" aria-hidden="true" />
            A–Z
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-4 [scrollbar-width:thin]">
          {loading ? (
            <div className="space-y-2.5 animate-pulse" role="status">
              <div className="h-16 rounded-2xl bg-tint" />
              <div className="h-16 rounded-2xl bg-tint" />
            </div>
          ) : error ? (
            <p className="rounded-xl bg-rose-bg p-3 text-sm font-medium text-rose-fg" role="alert">
              {error}
            </p>
          ) : sortedWords.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-canvas-2 p-6 text-center">
              <p className="text-sm font-bold text-ink">Chưa có từ nào trong giỏ</p>
              <p className="mt-1 text-xs leading-5 text-ink/75">
                Bôi đen bất kỳ từ tiếng Anh nào trong bài đọc hoặc đáp án để tra nghĩa và thêm vào giỏ.
              </p>
            </div>
          ) : (
            sortedWords.map((word) => (
              <article
                key={`${word.word}-${word.partOfSpeech ?? ""}`}
                className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-canvas-2 p-3.5 transition-colors hover:border-accent/50"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <strong className="text-sm font-extrabold text-ink">{word.word}</strong>
                    {word.partOfSpeech && (
                      <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-ink">
                        {word.partOfSpeech}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-ink-2">
                    {word.meaningVi || "Chưa có nghĩa tiếng Việt"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWordToSave(word)}
                  aria-label={`Lưu từ ${word.word} vào bộ sưu tập`}
                  title="Lưu vào bộ sưu tập học"
                  className="toeic-pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            ))
          )}
        </div>

        <footer className="shrink-0 border-t border-line bg-canvas-2 p-4">
          <Link
            href="/app"
            className="toeic-pressable inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-extrabold text-on-accent shadow-sm hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            Học ngay
          </Link>
        </footer>
      </aside>
      <ToeicVocabularySaveDialog
        testId={testId}
        item={wordToSave}
        open={Boolean(wordToSave)}
        onClose={() => setWordToSave(null)}
      />
    </>
  );
}
