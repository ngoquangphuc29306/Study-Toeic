'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { uniqueQuizLabels } from '@/lib/quiz/labels';
import { splitCollocationStem } from '../content/collocations';
import type { RoundReveal } from '../types/reveal';

export interface CollocationRoundPrompt {
  stem: string;
  meaning: string;
  options: readonly [string, string, string, string];
}

export function parseCollocationRoundPrompt(
  raw?: Record<string, unknown>,
): CollocationRoundPrompt | null {
  if (!raw || typeof raw.stem !== 'string' || !Array.isArray(raw.options)) return null;
  const stem = raw.stem.trim();
  const meaning = typeof raw.meaning === 'string' ? raw.meaning.trim() : '';
  const options = raw.options.map((item) => String(item ?? '').trim()).filter(Boolean);
  if (!stem || !meaning || options.length !== 4) return null;
  if (uniqueQuizLabels(options).length < 4) return null;
  return {
    stem,
    meaning,
    options: [options[0]!, options[1]!, options[2]!, options[3]!],
  };
}

export function CollocationRound({
  round,
  prompt,
  selectedIndex,
  submitted,
  disabled,
  reveal,
  onSubmit,
}: {
  round: number;
  prompt: CollocationRoundPrompt;
  selectedIndex: number | null;
  submitted: boolean;
  disabled: boolean;
  reveal?: RoundReveal | null;
  onSubmit: (optionIndex: number) => void;
}) {
  const lockedRoundRef = useRef<number | null>(null);
  const [lockedRound, setLockedRound] = useState<number | null>(null);
  const isLocked = disabled || submitted || Boolean(reveal) || lockedRound === round;

  const commitChoice = useCallback(
    (index: number) => {
      if (disabled || submitted || Boolean(reveal) || lockedRoundRef.current === round) return;
      if (index < 0 || index >= 4) return;
      lockedRoundRef.current = round;
      setLockedRound(round);
      onSubmit(index);
    },
    [disabled, onSubmit, reveal, round, submitted],
  );

  // Keep latest commitChoice in a ref so the 1-4 keydown listener never churns across timer ticks.
  const commitChoiceRef = useRef(commitChoice);
  useEffect(() => {
    commitChoiceRef.current = commitChoice;
  }, [commitChoice]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      const idx = Number(event.key) - 1;
      if (idx >= 0 && idx < 4) {
        event.preventDefault();
        commitChoiceRef.current(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const correctIdx = typeof reveal?.answerKey === 'number' ? reveal.answerKey : null;
  const pickedIdx = typeof reveal?.answer === 'number' ? reveal.answer : selectedIndex;
  const isRevealing = Boolean(reveal && correctIdx !== null);
  const revealedWord = isRevealing && correctIdx !== null ? prompt.options[correctIdx] : null;
  const stemParts = splitCollocationStem(prompt.stem);

  return (
    <div className="mt-6 space-y-6">
      {/* Collocation Phrase + Inline Blank Slot + Vietnamese Meaning Quote */}
      <div className="text-center">
        <h2
          data-collocation-stem="true"
          className="text-2xl font-black leading-snug tracking-tight text-ink sm:text-3xl"
        >
          {stemParts ? (
            <>
              <span>{stemParts.before}</span>
              {revealedWord ? (
                <span
                  data-collocation-filled="true"
                  className="mx-1 inline-block border-b-[3px] border-ok-text px-1.5 pb-0.5 text-ok-text"
                >
                  {revealedWord}
                </span>
              ) : (
                <span
                  aria-label="chỗ trống cần điền"
                  className="mx-1.5 inline-block min-w-[96px] border-b-[3px] border-dashed border-accent/70 align-baseline sm:min-w-[120px]"
                >
                  &nbsp;
                </span>
              )}
              <span>{stemParts.after}</span>
            </>
          ) : (
            prompt.stem
          )}
        </h2>
        <p className="mt-2 text-sm font-semibold text-ink-2">“{prompt.meaning}”</p>
      </div>

      {/* 2x2 Option Grid */}
      <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Chọn từ đi kèm">
        {prompt.options.map((word, idx) => {
          const isCorrectChoice = isRevealing && idx === correctIdx;
          const isWrongChoice = isRevealing && idx === pickedIdx && idx !== correctIdx;
          const isDimmed = isRevealing && !isCorrectChoice && !isWrongChoice;
          const isSelected = !isRevealing && pickedIdx === idx;

          return (
            <button
              key={`${round}-${idx}`}
              type="button"
              disabled={isLocked}
              onClick={() => commitChoice(idx)}
              data-choice-state={
                isCorrectChoice
                  ? 'correct'
                  : isWrongChoice
                    ? 'wrong'
                    : isSelected
                      ? 'selected'
                      : 'idle'
              }
              className={`flex min-h-[54px] items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed ${
                isCorrectChoice
                  ? 'border-ok-text bg-ok-bg text-ok-text'
                  : isWrongChoice
                    ? 'border-rose-fg bg-rose-bg text-rose-fg'
                    : isDimmed
                      ? 'border-line/80 bg-surface text-ink-3 opacity-65'
                      : isSelected
                        ? 'border-accent bg-tint text-accent-text shadow-[0_0_0_2px_rgba(236,72,153,0.16)]'
                        : 'border-line bg-canvas text-ink hover:border-accent/50 hover:bg-canvas-2'
              }`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs font-extrabold ${
                  isCorrectChoice
                    ? 'border-ok-text bg-ok-dot text-on-accent'
                    : isWrongChoice
                      ? 'border-rose-fg/30 bg-surface text-rose-fg'
                      : isDimmed
                        ? 'border-line bg-canvas-2 text-ink-3'
                        : isSelected
                          ? 'border-accent bg-accent text-on-accent'
                          : 'border-line bg-surface text-accent-text'
                }`}
              >
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1 break-words leading-5">{word}</span>
            </button>
          );
        })}
      </div>

      <p className="hidden text-center text-[11px] font-medium text-ink-3 sm:block">
        Nhấn{' '}
        <kbd className="rounded border border-line bg-canvas-2 px-1.5 py-0.5 font-mono text-[10px] font-bold text-accent-text">
          1–4
        </kbd>{' '}
        hoặc chạm để chọn nhanh
      </p>
    </div>
  );
}
