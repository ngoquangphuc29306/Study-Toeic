'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { uniqueQuizLabels } from '@/lib/quiz/labels';
import type { RoundReveal } from '../types/reveal';

export interface MatchingRoundPrompt {
  left: readonly [string, string, string, string];
  right: readonly [string, string, string, string];
}

export type MatchingPairs = [
  number | null,
  number | null,
  number | null,
  number | null,
];

const EMPTY_PAIRS: MatchingPairs = [null, null, null, null];

const PAIR_PALETTES = [
  {
    tile: 'border-[#F472B6] bg-[#FFF1F2] text-[#9D174D]',
    badge: 'bg-[#EC4899] text-white border-[#EC4899]',
  },
  {
    tile: 'border-sky-400 bg-sky-50 text-sky-900',
    badge: 'bg-sky-500 text-white border-sky-500',
  },
  {
    tile: 'border-amber-400 bg-amber-50 text-amber-900',
    badge: 'bg-amber-500 text-white border-amber-500',
  },
  {
    tile: 'border-emerald-400 bg-emerald-50 text-emerald-900',
    badge: 'bg-emerald-500 text-white border-emerald-500',
  },
] as const;

export function parseMatchingRoundPrompt(raw?: Record<string, unknown>): MatchingRoundPrompt | null {
  if (!raw || !Array.isArray(raw.left) || !Array.isArray(raw.right)) return null;
  const left = raw.left.map((item) => String(item ?? '').trim()).filter(Boolean);
  const right = raw.right.map((item) => String(item ?? '').trim()).filter(Boolean);
  if (left.length !== 4 || right.length !== 4) return null;
  if (uniqueQuizLabels(left).length < 4 || uniqueQuizLabels(right).length < 4) return null;
  return {
    left: [left[0]!, left[1]!, left[2]!, left[3]!],
    right: [right[0]!, right[1]!, right[2]!, right[3]!],
  };
}

export function normalizeMatchingAnswer(raw: unknown): MatchingPairs {
  if (!Array.isArray(raw) || raw.length !== 4) return [...EMPTY_PAIRS];
  const seenRight = new Set<number>();
  const out: MatchingPairs = [null, null, null, null];
  for (let i = 0; i < 4; i += 1) {
    const val = raw[i];
    if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val < 4 && !seenRight.has(val)) {
      out[i] = val;
      seenRight.add(val);
    }
  }
  return out;
}

export function applyMatchingPair(
  current: MatchingPairs,
  leftIndex: number,
  rightIndex: number,
): MatchingPairs {
  const next: MatchingPairs = [...current];
  // Remove any existing link pointing to the same right tile
  for (let i = 0; i < 4; i += 1) {
    if (next[i] === rightIndex) next[i] = null;
  }
  next[leftIndex] = rightIndex;
  return next;
}

export function MatchingRound({
  round,
  prompt,
  initialPairs,
  initialRevision,
  submitted,
  saving,
  reveal,
  onSavePairs,
}: {
  round: number;
  prompt: MatchingRoundPrompt;
  initialPairs: MatchingPairs;
  initialRevision: number;
  submitted: boolean;
  saving: boolean;
  reveal?: RoundReveal | null;
  onSavePairs: (pairs: MatchingPairs, revision: number, isComplete: boolean) => Promise<boolean> | void;
}) {
  const [pairs, setPairs] = useState<MatchingPairs>(() => [...initialPairs]);
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [selectedRight, setSelectedRight] = useState<number | null>(null);
  const revisionRef = useRef<number>(initialRevision);
  const finalizedRef = useRef<boolean>(submitted);

  // Sync monotonically if a higher server revision arrives (e.g. reconnect)
  useEffect(() => {
    if (initialRevision > revisionRef.current) {
      revisionRef.current = initialRevision;
    }
    if (submitted) {
      finalizedRef.current = true;
    }
  }, [initialRevision, submitted]);

  const commitPairs = useCallback(
    (next: MatchingPairs) => {
      if (finalizedRef.current || submitted) return;
      const isComplete = next.every((val) => val !== null);
      revisionRef.current += 1;
      if (isComplete) {
        finalizedRef.current = true;
      }
      setPairs(next);
      setSelectedLeft(null);
      setSelectedRight(null);
      const result = onSavePairs(next, revisionRef.current, isComplete);
      if (isComplete && result && typeof (result as Promise<boolean>).then === 'function') {
        void (result as Promise<boolean>).then((ok) => {
          if (!ok) {
            finalizedRef.current = false;
          }
        });
      }
    },
    [onSavePairs, submitted],
  );

  const handleClickLeft = (leftIdx: number) => {
    if (submitted || finalizedRef.current) return;
    // Clicking an already-paired left tile unpairs it so the learner can edit freely
    if (pairs[leftIdx] !== null && selectedRight === null) {
      const next: MatchingPairs = [...pairs];
      next[leftIdx] = null;
      commitPairs(next);
      return;
    }
    if (selectedRight !== null) {
      commitPairs(applyMatchingPair(pairs, leftIdx, selectedRight));
      return;
    }
    setSelectedLeft((prev) => (prev === leftIdx ? null : leftIdx));
  };

  const handleClickRight = (rightIdx: number) => {
    if (submitted || finalizedRef.current) return;
    const pairedLeft = pairs.findIndex((val) => val === rightIdx);
    if (pairedLeft !== -1 && selectedLeft === null) {
      const next: MatchingPairs = [...pairs];
      next[pairedLeft] = null;
      commitPairs(next);
      return;
    }
    if (selectedLeft !== null) {
      commitPairs(applyMatchingPair(pairs, selectedLeft, rightIdx));
      return;
    }
    setSelectedRight((prev) => (prev === rightIdx ? null : rightIdx));
  };

  const matchedCount = pairs.filter((val) => val !== null).length;

  const answerKeyPairs =
    reveal && Array.isArray(reveal.answerKey) && reveal.answerKey.length === 4
      ? (reveal.answerKey as number[])
      : null;
  const submittedPairs = reveal ? normalizeMatchingAnswer(reveal.answer) : pairs;
  const isRevealing = Boolean(reveal && answerKeyPairs);
  const wrongCorrections = isRevealing && answerKeyPairs
    ? prompt.left
        .map((word, leftIdx) => {
          const expectedRightIdx = answerKeyPairs[leftIdx];
          if (typeof expectedRightIdx !== 'number') return null;
          if (submittedPairs[leftIdx] === expectedRightIdx) return null;
          return {
            word,
            meaning: prompt.right[expectedRightIdx] ?? '',
          };
        })
        .filter((item): item is { word: string; meaning: string } => item !== null)
    : [];

  return (
    <div className="mt-5 space-y-4">
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Bảng nối 4 cặp từ và nghĩa">
        {/* Left Column: English Words */}
        <div className="space-y-2.5" aria-label="Cột từ tiếng Anh">
          {prompt.left.map((word, leftIdx) => {
            const isPaired = pairs[leftIdx] !== null;
            const isActive = selectedLeft === leftIdx;
            const palette = PAIR_PALETTES[leftIdx % PAIR_PALETTES.length]!;
            const isCorrectReveal =
              isRevealing && answerKeyPairs !== null && submittedPairs[leftIdx] === answerKeyPairs[leftIdx];
            const isWrongReveal = isRevealing && !isCorrectReveal;

            return (
              <button
                key={`left-${round}-${leftIdx}`}
                type="button"
                disabled={submitted || isRevealing}
                aria-pressed={isActive || isPaired}
                onClick={() => handleClickLeft(leftIdx)}
                data-match-state={isCorrectReveal ? 'correct' : isWrongReveal ? 'wrong' : 'idle'}
                className={`flex min-h-[54px] w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed ${
                  isCorrectReveal
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                    : isWrongReveal
                      ? 'border-rose-400 bg-rose-50 text-rose-600'
                      : isPaired
                        ? palette.tile
                        : isActive
                          ? 'border-[#EC4899] bg-[#FFF1F2] text-[#9D174D] shadow-[0_0_0_2px_rgba(236,72,153,0.2)]'
                          : 'border-[#FCE7F3] bg-[#FFFBFD] text-[#493B42] hover:border-[#F9A8D4] hover:bg-[#FFF9FB]'
                }`}
              >
                <span className="min-w-0 flex-1 break-words leading-5">{word}</span>
                {!isRevealing && isPaired && (
                  <span
                    aria-hidden="true"
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] font-black ${palette.badge}`}
                  >
                    {leftIdx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Column: Vietnamese Meanings */}
        <div className="space-y-2.5" aria-label="Cột nghĩa tiếng Việt">
          {prompt.right.map((meaning, rightIdx) => {
            const pairedLeftIdx = pairs.findIndex((val) => val === rightIdx);
            const isPaired = pairedLeftIdx !== -1;
            const isActive = selectedRight === rightIdx;
            const palette = isPaired ? PAIR_PALETTES[pairedLeftIdx % PAIR_PALETTES.length]! : null;
            const isCorrectReveal =
              isRevealing &&
              answerKeyPairs !== null &&
              answerKeyPairs.some(
                (expectedRight, leftIdx) =>
                  expectedRight === rightIdx && submittedPairs[leftIdx] === expectedRight,
              );

            return (
              <button
                key={`right-${round}-${rightIdx}`}
                type="button"
                disabled={submitted || isRevealing}
                aria-pressed={isActive || isPaired}
                onClick={() => handleClickRight(rightIdx)}
                className={`flex min-h-[54px] w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed ${
                  isCorrectReveal
                    ? 'border-emerald-400 bg-emerald-50 font-extrabold text-emerald-700'
                    : isRevealing
                      ? 'border-slate-200 bg-white text-slate-600'
                      : isPaired && palette
                        ? palette.tile
                        : isActive
                          ? 'border-[#EC4899] bg-[#FFF1F2] text-[#9D174D] shadow-[0_0_0_2px_rgba(236,72,153,0.2)]'
                          : 'border-[#FCE7F3] bg-[#FFFBFD] text-[#493B42] hover:border-[#F9A8D4] hover:bg-[#FFF9FB]'
                }`}
              >
                <span className="min-w-0 flex-1 break-words leading-5">{meaning}</span>
                {!isRevealing && isPaired && palette && (
                  <span
                    aria-hidden="true"
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] font-black ${palette.badge}`}
                  >
                    {pairedLeftIdx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Wrong-pair correction summary box during reveal (matches Ảnh 2) */}
      {isRevealing && wrongCorrections.length > 0 ? (
        <div
          data-matching-corrections="true"
          className="space-y-1.5 rounded-2xl bg-slate-50/90 px-4 py-3 text-sm"
        >
          {wrongCorrections.map((item) => (
            <p key={item.word} className="font-bold text-[#1E293B]">
              {item.word} = <span className="text-emerald-600">{item.meaning}</span>
            </p>
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#7A5969] tabular-nums">
          <span>{matchedCount}/4 cặp · đủ 4 cặp là tự nộp</span>
          {saving && (
            <span className="inline-flex items-center gap-1 text-[#EC4899]" role="status">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Đang lưu…
            </span>
          )}
        </div>
      )}
    </div>
  );
}
