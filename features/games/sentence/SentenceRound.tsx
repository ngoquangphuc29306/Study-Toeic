'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  buildSentenceTiles,
  findBestMatchingOrder,
  formatSentenceFromOrder,
  normalizeChunkLabel,
} from '../content/etsSentences';
import type { RoundReveal } from '../types/reveal';

export interface SentenceRoundPrompt {
  chunks: readonly string[];
  meaning?: string | null;
}

export function parseSentenceRoundPrompt(
  raw?: Record<string, unknown>,
): SentenceRoundPrompt | null {
  if (!raw || !Array.isArray(raw.chunks)) return null;
  const chunks = raw.chunks.map((item) => String(item ?? '').trim()).filter(Boolean);
  if (chunks.length < 3) return null;
  const meaningRaw =
    typeof raw.meaning === 'string'
      ? raw.meaning
      : typeof raw.translation === 'string'
        ? raw.translation
        : '';
  return {
    chunks,
    meaning: meaningRaw.trim() || null,
  };
}

function parseValidOrders(raw: unknown, chunkCount: number): number[][] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is unknown[] => Array.isArray(entry) && entry.length === chunkCount)
    .map((entry) => entry.map((v) => Number(v)))
    .filter((entry) => entry.every((n) => Number.isInteger(n) && n >= 0 && n < chunkCount));
}

function parseSubmittedOrder(raw: unknown, chunkCount: number): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    const n = Number(item);
    if (Number.isInteger(n) && n >= 0 && n < chunkCount && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

export function SentenceRound({
  round,
  prompt,
  initialOrder,
  submitted,
  disabled,
  reveal,
  onSubmit,
}: {
  round: number;
  prompt: SentenceRoundPrompt;
  initialOrder?: readonly number[];
  submitted: boolean;
  disabled: boolean;
  reveal?: RoundReveal | null;
  onSubmit: (order: number[]) => void;
}) {
  const tiles = useMemo(() => buildSentenceTiles(prompt.chunks), [prompt.chunks]);
  const [placedIds, setPlacedIds] = useState<number[]>(() =>
    initialOrder ? parseSubmittedOrder(initialOrder, prompt.chunks.length) : [],
  );
  const [lockedRound, setLockedRound] = useState<number | null>(null);
  const lockedRoundRef = useRef<number | null>(null);

  const isRevealing = Boolean(reveal);
  const isLocked = disabled || submitted || isRevealing || lockedRound === round;
  const isComplete = placedIds.length === tiles.length;

  const placedSet = useMemo(() => new Set(placedIds), [placedIds]);

  const handlePickTile = useCallback(
    (tileId: number) => {
      if (isLocked) return;
      setPlacedIds((prev) => (prev.includes(tileId) ? prev : [...prev, tileId]));
    },
    [isLocked],
  );

  const handleRemovePlaced = useCallback(
    (tileId: number) => {
      if (isLocked) return;
      setPlacedIds((prev) => prev.filter((id) => id !== tileId));
    },
    [isLocked],
  );

  const handleReset = useCallback(() => {
    if (isLocked) return;
    setPlacedIds([]);
  }, [isLocked]);

  const handleSubmit = useCallback(() => {
    if (isLocked || lockedRoundRef.current === round) return;
    if (placedIds.length !== tiles.length) return;
    lockedRoundRef.current = round;
    setLockedRound(round);
    onSubmit(placedIds);
  }, [isLocked, onSubmit, placedIds, round, tiles.length]);

  const actionsRef = useRef({ handleSubmit, placedIds, isLocked });
  useEffect(() => {
    actionsRef.current = { handleSubmit, placedIds, isLocked };
  }, [handleSubmit, isLocked, placedIds]);

  // Enter submits when all tiles are placed; Backspace pops the last placed tile.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      if (actionsRef.current.isLocked) return;
      if (event.key === 'Enter' && actionsRef.current.placedIds.length === tiles.length) {
        event.preventDefault();
        actionsRef.current.handleSubmit();
      } else if (event.key === 'Backspace' && actionsRef.current.placedIds.length > 0) {
        event.preventDefault();
        setPlacedIds((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tiles.length]);

  // Reveal calculations (per-tile green/red status + full correct sentence banner per Ảnh 3 & 4)
  const validOrders = useMemo(
    () => (reveal ? parseValidOrders(reveal.answerKey, prompt.chunks.length) : []),
    [prompt.chunks.length, reveal],
  );
  const revealedOrder = useMemo(() => {
    if (!reveal) return placedIds;
    const fromServer = parseSubmittedOrder(reveal.answer, prompt.chunks.length);
    return fromServer.length > 0 ? fromServer : placedIds;
  }, [placedIds, prompt.chunks.length, reveal]);
  const bestOrder = useMemo(
    () => (reveal ? findBestMatchingOrder(prompt.chunks, revealedOrder, validOrders) : null),
    [prompt.chunks, reveal, revealedOrder, validOrders],
  );
  const correctSentence = useMemo(
    () => (bestOrder ? formatSentenceFromOrder(prompt.chunks, bestOrder) : null),
    [bestOrder, prompt.chunks],
  );
  const isRevealPerfect = Boolean(reveal && reveal.accuracy >= 1);

  const visiblePlaced = isRevealing ? revealedOrder : placedIds;

  return (
    <div className="mt-5 space-y-4">
      {/* Optional Vietnamese Translation Hint */}
      {prompt.meaning && (
        <p className="text-center text-sm font-medium italic text-[#64748B]">
          “{prompt.meaning}”
        </p>
      )}

      {/* Sentence Assembly Drop Zone */}
      <div
        role="region"
        aria-label="Khu vực ghép câu"
        data-sentence-zone="true"
        className={`flex min-h-[76px] flex-wrap items-center gap-2 rounded-2xl border-[1.5px] border-dashed p-3.5 transition-colors ${
          isRevealing
            ? isRevealPerfect
              ? 'border-emerald-300 bg-emerald-50/40'
              : 'border-rose-300 bg-rose-50/40'
            : 'border-sky-300/90 bg-[#F8FBFF]'
        }`}
      >
        {visiblePlaced.length === 0 ? (
          <span className="text-sm font-medium text-slate-400">
            Chạm các mảnh bên dưới theo đúng thứ tự...
          </span>
        ) : (
          visiblePlaced.map((tileId, pos) => {
            const text = prompt.chunks[tileId] ?? '';
            const tileMatches =
              isRevealing && bestOrder !== null
                ? normalizeChunkLabel(text) ===
                  normalizeChunkLabel(prompt.chunks[bestOrder[pos]!] ?? '')
                : null;

            return (
              <button
                key={`placed-${round}-${tileId}`}
                type="button"
                disabled={isLocked}
                onClick={() => handleRemovePlaced(tileId)}
                data-placed-tile={tileId}
                data-tile-state={
                  tileMatches === true ? 'correct' : tileMatches === false ? 'wrong' : 'placed'
                }
                className={`inline-flex min-h-[38px] items-center rounded-xl border px-3.5 py-1.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-default ${
                  tileMatches === true
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                    : tileMatches === false
                      ? 'border-rose-400 bg-rose-50 text-rose-600'
                      : 'border-blue-400 bg-blue-50/90 text-[#1E293B] hover:border-rose-300 hover:bg-rose-50/70'
                }`}
              >
                {text}
              </button>
            );
          })
        )}
      </div>

      {/* Reveal Correct Sentence Banner (Ảnh 3 & 4) OR Word Bank + Controls (Ảnh 1 & 2) */}
      {isRevealing ? (
        correctSentence && !isRevealPerfect ? (
          <div
            data-sentence-correction="true"
            className="rounded-2xl bg-emerald-50 px-4 py-3 text-center text-sm font-extrabold text-emerald-700"
          >
            {correctSentence}
          </div>
        ) : null
      ) : (
        <>
          {/* Chunk Bank — picked tiles leave dashed ghost slots so remaining tiles never jump */}
          <div
            role="group"
            aria-label="Kho mảnh từ"
            className="flex flex-wrap items-center justify-center gap-2 pt-1"
          >
            {tiles.map((tile) => {
              const isUsed = placedSet.has(tile.id);
              return (
                <button
                  key={`bank-${round}-${tile.id}`}
                  type="button"
                  disabled={isLocked || isUsed}
                  onClick={() => handlePickTile(tile.id)}
                  data-bank-tile={tile.id}
                  aria-hidden={isUsed ? 'true' : undefined}
                  tabIndex={isUsed ? -1 : 0}
                  className={`inline-flex min-h-[40px] items-center rounded-xl border px-3.5 py-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                    isUsed
                      ? 'pointer-events-none border-dashed border-slate-200 bg-transparent text-transparent select-none'
                      : 'border-slate-200/90 bg-white text-[#1E293B] shadow-2xs hover:border-blue-300 hover:bg-blue-50/40 active:scale-95'
                  }`}
                >
                  {tile.text}
                </button>
              );
            })}
          </div>

          {/* Footer Action Row: Reset + Submit */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={isLocked || placedIds.length === 0}
              onClick={handleReset}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Xếp lại
            </button>

            <button
              type="button"
              disabled={isLocked || !isComplete}
              onClick={handleSubmit}
              className={`inline-flex min-h-11 items-center justify-center rounded-2xl px-6 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                isComplete && !isLocked
                  ? 'bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white shadow-sm hover:from-[#DB2777] hover:to-[#EC4899]'
                  : 'cursor-not-allowed bg-slate-100 text-slate-400'
              }`}
            >
              Nộp
            </button>
          </div>
        </>
      )}
    </div>
  );
}
