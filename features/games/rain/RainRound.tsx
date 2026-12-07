'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CloudRain, CornerDownLeft, PauseCircle, PlayCircle } from 'lucide-react';
import type { RoundReveal } from '../types/reveal';

export interface RainRoundPrompt {
  meaning: string;
  partOfSpeech?: string | null;
  wordLengths?: number[];
}

const REDUCED_MOTION_KEY = 'easytoeic.game.rain.reducedMotion';

function readStoredReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(REDUCED_MOTION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function parseRainRoundPrompt(raw?: Record<string, unknown>): RainRoundPrompt | null {
  if (!raw || typeof raw.meaning !== 'string') return null;
  const meaning = raw.meaning.trim();
  if (!meaning) return null;
  const wordLengths = Array.isArray(raw.wordLengths)
    ? raw.wordLengths
        .map((n) => (typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0))
        .filter((n) => n > 0)
    : undefined;
  return {
    meaning,
    partOfSpeech:
      typeof raw.partOfSpeech === 'string' && raw.partOfSpeech.trim()
        ? raw.partOfSpeech.trim()
        : null,
    wordLengths: wordLengths && wordLengths.length > 0 ? wordLengths : undefined,
  };
}

function computeFallProgress(
  deadlineMs: number | null,
  clockOffsetMs: number,
  durationSec: number,
): number {
  if (!deadlineMs || !Number.isFinite(deadlineMs) || durationSec <= 0) return 0;
  const serverNow = Date.now() + clockOffsetMs;
  const remainingMs = Math.max(0, deadlineMs - serverNow);
  const totalMs = durationSec * 1000;
  return Math.min(1, Math.max(0, 1 - remainingMs / totalMs));
}

export function RainRound({
  round,
  prompt,
  deadlineMs,
  clockOffsetMs,
  durationSec = 15,
  submitted,
  disabled,
  initialAnswer,
  reveal,
  onSubmit,
}: {
  round: number;
  prompt: RainRoundPrompt;
  deadlineMs: number | null;
  clockOffsetMs: number;
  durationSec?: number;
  submitted: boolean;
  disabled: boolean;
  initialAnswer?: string | null;
  reveal?: RoundReveal | null;
  onSubmit: (answer: string) => void;
}) {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    readStoredReducedMotion(),
  );

  const [value, setValue] = useState(() => initialAnswer ?? '');
  const [lockedRound, setLockedRound] = useState<number | null>(null);
  const [fallProgress, setFallProgress] = useState<number>(() =>
    computeFallProgress(deadlineMs, clockOffsetMs, durationSec),
  );

  const lockedRoundRef = useRef<number | null>(null);
  const isComposingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hasLanded = fallProgress >= 1;
  const isRevealing = Boolean(reveal);
  const isRevealCorrect = Boolean(reveal && reveal.accuracy >= 1);
  const isRevealWrong = Boolean(reveal && reveal.accuracy < 1);
  const revealedWord = (() => {
    if (!reveal) return null;
    if (typeof reveal.answerKey === 'string') return reveal.answerKey.trim();
    if (Array.isArray(reveal.answerKey)) {
      const first = reveal.answerKey.find((v) => typeof v === 'string' && v.trim());
      return typeof first === 'string' ? first.trim() : null;
    }
    return null;
  })();
  const isLocked = disabled || submitted || isRevealing || lockedRound === round || hasLanded;
  // Fixed exact length-hint slots per word (e.g. [6] => 6 slots, [3, 3, 5] => 3 groups)
  const hintWordLengths = useMemo(() => prompt.wordLengths ?? [], [prompt.wordLengths]);

  // Focus input automatically when a new round mounts (desktop & mobile)
  useEffect(() => {
    if (isLocked) return;
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [isLocked, round]);

  // Server-clock-driven 60fps falling progress — switching tabs cannot extend time
  useEffect(() => {
    if (submitted || isRevealing || lockedRound === round || !deadlineMs) return;
    let rafId = 0;
    const tick = () => {
      const next = computeFallProgress(deadlineMs, clockOffsetMs, durationSec);
      setFallProgress(next);
      if (next < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [clockOffsetMs, deadlineMs, durationSec, isRevealing, lockedRound, round, submitted]);

  const trySubmit = useCallback(
    (candidate: string) => {
      if (isComposingRef.current) return;
      if (isLocked || lockedRoundRef.current === round) return;
      const trimmed = candidate.trim();
      if (!trimmed) return;
      lockedRoundRef.current = round;
      setLockedRound(round);
      onSubmit(trimmed);
    },
    [isLocked, onSubmit, round],
  );

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    trySubmit(value);
  };

  // Auto-submits only once typed text exactly fills every length-hint slot (e.g.
  // "unique" for a [6] hint), per spec: "Khớp từ Anh ... thì tự nộp sau khi bàn
  // phím hoàn tất nhập ký tự." The server alone knows the accepted word/variants,
  // so the client can only detect "finished typing" by length, not by
  // correctness — the server still grades whatever gets submitted here.
  const maybeAutoSubmit = useCallback(
    (candidate: string) => {
      if (hintWordLengths.length === 0) return;
      const trimmed = candidate.trim();
      if (!trimmed) return;
      const typed = trimmed.split(/\s+/);
      if (typed.length !== hintWordLengths.length) return;
      const filled = typed.every((word, idx) => Array.from(word).length === hintWordLengths[idx]);
      if (filled) trySubmit(candidate);
    },
    [hintWordLengths, trySubmit],
  );

  useEffect(() => {
    if (isLocked || isComposingRef.current) return;
    maybeAutoSubmit(value);
  }, [isLocked, maybeAutoSubmit, value]);

  const toggleReducedMotion = () => {
    setReducedMotion((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(REDUCED_MOTION_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Vertical travel inside the 224px sky box (card height ~72px => safe travel 0..136px)
  const translateYPx = isRevealWrong && reveal?.timedOut
    ? 136
    : reducedMotion
      ? 64
      : Math.round(fallProgress * 136);
  const isUrgent = fallProgress >= 0.75 && !submitted && !isRevealing && lockedRound !== round;

  const displayTyped =
    isRevealCorrect && typeof reveal?.answer === 'string' ? reveal.answer : value;
  const typedWords = displayTyped.trimStart().split(/\s+/);

  return (
    <div className="mt-4 space-y-4">
      {/* Sky Falling Arena */}
      <div
        role="region"
        aria-label="Vùng rơi Mưa từ"
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        data-fall-progress={fallProgress.toFixed(2)}
        className={`relative h-[220px] overflow-hidden rounded-2xl border transition-colors sm:h-[232px] ${
          isRevealCorrect
            ? 'border-emerald-400 bg-gradient-to-b from-[#F4FAFF] via-[#DFF2FE] to-[#93C5FD]/80'
            : isRevealWrong || (hasLanded && !submitted)
              ? 'border-rose-400 bg-gradient-to-b from-[#F4FAFF] via-[#DFF2FE] to-[#93C5FD]/80'
              : isUrgent
                ? 'border-amber-300 bg-gradient-to-b from-[#F0F9FF] via-[#E0F2FE] to-[#FDE68A]/70'
                : 'border-sky-200/90 bg-gradient-to-b from-[#F4FAFF] via-[#DFF2FE] to-[#93C5FD]/80'
        }`}
      >
        {/* Subtle raindrop atmosphere lines */}
        {!reducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, rgba(255,255,255,0.75) 1px, transparent 1.5px), radial-gradient(circle at 75% 40%, rgba(255,255,255,0.75) 1px, transparent 1.5px), radial-gradient(circle at 45% 70%, rgba(255,255,255,0.7) 1px, transparent 1.5px)',
              backgroundSize: '90px 90px',
            }}
          />
        )}

        {/* Falling Vietnamese Meaning Cloud Card (transforms into solid green/red word+meaning reveal pill per Ảnh 5 & 6) */}
        <div
          data-rain-cloud="true"
          className="absolute inset-x-0 top-3 flex justify-center px-4 will-change-transform"
          style={{
            transform: `translate3d(0, ${translateYPx}px, 0)`,
          }}
        >
          {isRevealing && revealedWord ? (
            <div
              data-rain-reveal={isRevealCorrect ? 'correct' : 'wrong'}
              className={`inline-flex max-w-full flex-col items-center rounded-2xl px-6 py-3 text-center text-white shadow-lg ${
                isRevealCorrect
                  ? 'bg-gradient-to-b from-emerald-500 to-emerald-600 shadow-emerald-500/30'
                  : 'bg-gradient-to-b from-rose-500 to-red-600 shadow-rose-500/30'
              }`}
            >
              <span className="break-words text-lg font-black tracking-tight sm:text-xl">
                {revealedWord}
              </span>
              <span className="mt-0.5 text-xs font-semibold text-white/90">
                {prompt.meaning}
              </span>
            </div>
          ) : (
            <div
              className={`inline-flex max-w-full flex-col items-center rounded-2xl border bg-white px-5 py-2.5 text-center shadow-[0_8px_24px_rgba(14,165,233,0.18)] ${
                hasLanded && !submitted
                  ? 'border-rose-300 ring-2 ring-rose-200'
                  : isUrgent
                    ? 'border-amber-300'
                    : 'border-white/90'
              }`}
            >
              <div className="flex items-center gap-1.5 text-base font-black tracking-tight text-[#1E293B] sm:text-lg">
                <CloudRain
                  className={`h-4 w-4 shrink-0 ${
                    hasLanded && !submitted ? 'text-rose-500' : 'text-sky-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="break-words">{prompt.meaning}</span>
              </div>
              {prompt.partOfSpeech && (
                <span className="mt-0.5 text-xs font-semibold text-slate-500">
                  ({prompt.partOfSpeech})
                </span>
              )}
            </div>
          )}
        </div>

        {/* Ground warning strip before server reveal arrives */}
        {hasLanded && !submitted && !isRevealing && (
          <div className="absolute inset-x-0 bottom-2 flex justify-center">
            <span className="rounded-full bg-rose-600 px-3 py-0.5 text-[11px] font-extrabold text-white shadow-xs">
              Đã chạm đất · Đang chấm…
            </span>
          </div>
        )}
      </div>

      {/* Exact Word-Length Underscore Hints (turns emerald on correct per Ảnh 5) */}
      {hintWordLengths.length > 0 && (
        <div
          aria-label={`Gợi ý độ dài: ${hintWordLengths.map((n) => `${n} chữ cái`).join(', ')}`}
          data-rain-slots="true"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-2"
        >
          {hintWordLengths.map((wordLen, wordIdx) => {
            const chars = Array.from(typedWords[wordIdx] ?? '');
            return (
              <div key={wordIdx} className="inline-flex items-center gap-1.5">
                {Array.from({ length: wordLen }).map((_, charIdx) => {
                  const ch = chars[charIdx];
                  return (
                    <span
                      key={charIdx}
                      data-rain-slot="true"
                      className={`inline-flex h-6 min-w-[20px] items-end justify-center border-b-2 pb-0.5 font-mono text-sm font-black uppercase transition-colors ${
                        isRevealCorrect
                          ? 'border-emerald-500 text-emerald-600'
                          : ch
                            ? 'border-sky-500 text-[#1E293B]'
                            : 'border-slate-300/90 text-transparent'
                      }`}
                    >
                      {ch ?? '_'}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Typing Input + Submit */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            ref={inputRef}
            type="text"
            value={value}
            disabled={isLocked}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="send"
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={(event) => {
              isComposingRef.current = false;
              // The auto-submit effect only re-runs on a `value` change; if composition
              // ends without one (the last keystroke already matched), check here too.
              maybeAutoSubmit(event.currentTarget.value);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
            }}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Gõ từ tiếng Anh..."
            aria-label="Gõ từ tiếng Anh tương ứng với nghĩa đang rơi"
            className="min-h-12 w-full rounded-2xl border-2 border-sky-400 bg-white px-4 pr-12 text-sm font-bold text-[#1E293B] shadow-2xs transition placeholder:font-semibold placeholder:text-slate-400 focus-visible:border-[#EC4899] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]/40 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={isLocked || !value.trim()}
            aria-label="Gửi đáp án"
            className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-xs transition hover:from-sky-600 hover:to-cyan-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CornerDownLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>

      {/* Hint + Reduced Motion Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#9B8591]">
        <span>
          {hintWordLengths.length > 0 ? (
            <>Gõ đủ số ô gợi ý sẽ tự nộp, hoặc nhấn Enter trước khi chạm đất</>
          ) : (
            <>
              Gõ từ tiếng Anh rồi nhấn{' '}
              <kbd className="rounded border border-[#FCE7F3] bg-[#FFF9FB] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9D174D]">
                Enter
              </kbd>{' '}
              trước khi chạm đất
            </>
          )}
        </span>
        <button
          type="button"
          aria-pressed={reducedMotion}
          onClick={toggleReducedMotion}
          className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-[#FBCFE8] bg-white px-2.5 text-[11px] font-bold text-[#9D174D] hover:bg-[#FFF1F2]"
        >
          {reducedMotion ? (
            <>
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đã giảm chuyển động</span>
            </>
          ) : (
            <>
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Giảm chuyển động</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
