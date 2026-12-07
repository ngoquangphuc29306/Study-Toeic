'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import { uniqueQuizLabels } from '@/lib/quiz/labels';
import type { RoundReveal } from '../types/reveal';

export interface QuizRoundPrompt {
  word: string;
  partOfSpeech?: string | null;
  phonetic?: string | null;
  options: ReadonlyArray<string>;
}

export function parseQuizRoundPrompt(raw?: Record<string, unknown>): QuizRoundPrompt | null {
  if (!raw || typeof raw.word !== 'string' || !Array.isArray(raw.options)) return null;
  const word = raw.word.trim();
  const options = raw.options.map((item) => String(item ?? '').trim()).filter(Boolean);
  if (!word || options.length !== 4) return null;
  // Guard: never render a 4-choice quiz if fewer than 4 distinct meanings exist
  if (uniqueQuizLabels(options).length < 4) return null;
  return {
    word,
    partOfSpeech: typeof raw.partOfSpeech === 'string' && raw.partOfSpeech.trim() ? raw.partOfSpeech.trim() : null,
    phonetic: typeof raw.phonetic === 'string' && raw.phonetic.trim() ? raw.phonetic.trim() : null,
    options,
  };
}

function speakEnglishWord(word: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis failures on restricted devices
  }
}

export function QuizRound({
  round,
  prompt,
  selectedIndex,
  submitted,
  disabled,
  reveal,
  onSubmit,
}: {
  round: number;
  prompt: QuizRoundPrompt;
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
      if (disabled || submitted || lockedRoundRef.current === round) return;
      if (index < 0 || index >= prompt.options.length) return;
      lockedRoundRef.current = round;
      setLockedRound(round);
      onSubmit(index);
    },
    [disabled, onSubmit, prompt.options.length, round, submitted],
  );

  // `commitChoice` changes identity on every parent re-render (it closes over the
  // `onSubmit` prop, which GameShell recreates every ~250ms while a round is active).
  // Keeping the latest version in a ref lets the keydown listener below stay attached
  // for the whole round instead of being torn down and rebuilt 4x/sec.
  const commitChoiceRef = useRef(commitChoice);
  useEffect(() => {
    commitChoiceRef.current = commitChoice;
  }, [commitChoice]);

  // Number keys 1-4 select an option; ignore key-repeat and locked rounds
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      if (event.key === 'a' || event.key === 'A') {
        event.preventDefault();
        speakEnglishWord(prompt.word);
        return;
      }
      const idx = Number(event.key) - 1;
      if (idx >= 0 && idx < prompt.options.length) {
        event.preventDefault();
        commitChoiceRef.current(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prompt.options.length, prompt.word]);

  const metaText = useMemo(() => {
    const parts: string[] = [];
    if (prompt.partOfSpeech) parts.push(`(${prompt.partOfSpeech})`);
    if (prompt.phonetic) parts.push(prompt.phonetic);
    return parts.join(' · ');
  }, [prompt.partOfSpeech, prompt.phonetic]);

  return (
    <div className="mt-6 space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center justify-center gap-2.5">
          <h2 className="text-2xl font-black tracking-tight text-[#493B42] sm:text-3xl">
            {prompt.word}
          </h2>
          <button
            type="button"
            onClick={() => speakEnglishWord(prompt.word)}
            aria-label={`Nghe phát âm ${prompt.word}`}
            title="Nghe phát âm (phím A)"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#FBCFE8] bg-[#FFF9FB] text-[#EC4899] transition hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {metaText && (
          <p className="mt-1.5 text-xs font-semibold text-[#7A5969] sm:text-sm">
            {metaText}
          </p>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label="Chọn nghĩa tiếng Việt">
        {prompt.options.map((meaning, idx) => {
          const correctIdx = typeof reveal?.answerKey === 'number' ? reveal.answerKey : null;
          const pickedIdx =
            typeof reveal?.answer === 'number' ? reveal.answer : selectedIndex;
          const isRevealing = Boolean(reveal && correctIdx !== null);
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
              className={`flex min-h-[54px] items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed ${
                isCorrectChoice
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                  : isWrongChoice
                    ? 'border-rose-300 bg-rose-50 text-rose-600'
                    : isDimmed
                      ? 'border-slate-200/80 bg-white text-slate-400 opacity-60'
                      : isSelected
                        ? 'border-[#EC4899] bg-[#FFF1F2] text-[#9D174D] shadow-[0_0_0_2px_rgba(236,72,153,0.16)]'
                        : 'border-[#FCE7F3] bg-[#FFFBFD] text-[#493B42] hover:border-[#F9A8D4] hover:bg-[#FFF9FB]'
              }`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs font-extrabold ${
                  isCorrectChoice
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : isWrongChoice
                      ? 'border-rose-200 bg-white text-rose-500'
                      : isDimmed
                        ? 'border-slate-200 bg-slate-50 text-slate-400'
                        : isSelected
                          ? 'border-[#EC4899] bg-[#EC4899] text-white'
                          : 'border-[#FBCFE8] bg-white text-[#9D174D]'
                }`}
              >
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1 break-words leading-5">{meaning}</span>
              {isCorrectChoice && (
                <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <p className="hidden text-center text-[11px] font-medium text-[#9B8591] sm:block">
        Nhấn <kbd className="rounded border border-[#FCE7F3] bg-[#FFF9FB] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9D174D]">1–4</kbd> chọn nhanh ·{' '}
        <kbd className="rounded border border-[#FCE7F3] bg-[#FFF9FB] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9D174D]">A</kbd> nghe phát âm
      </p>
    </div>
  );
}
