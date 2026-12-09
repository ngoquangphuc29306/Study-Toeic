'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, LoaderCircle, RefreshCcw, Send, Volume2 } from 'lucide-react';
import { createBrowserToeicMediaClient } from '@/features/toeic-tests/services/toeicMediaClient';
import { evaluateGameDictation } from './wordAccuracy';
import type { RoundReveal } from '../types/reveal';

export interface DictationRoundPrompt {
  audioPath: string;
  testId: string | null;
  start?: number | null;
  end?: number | null;
  wordLengths?: number[];
}

export function parseDictationRoundPrompt(
  raw?: Record<string, unknown>,
): DictationRoundPrompt | null {
  if (!raw || typeof raw.audioPath !== 'string' || !raw.audioPath.trim()) return null;
  const wordLengths = Array.isArray(raw.wordLengths)
    ? raw.wordLengths
        .map((n) => (typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0))
        .filter((n) => n > 0)
    : undefined;
  return {
    audioPath: raw.audioPath.trim(),
    testId: typeof raw.testId === 'string' && raw.testId.trim() ? raw.testId.trim() : null,
    start: typeof raw.start === 'number' && Number.isFinite(raw.start) ? raw.start : null,
    end: typeof raw.end === 'number' && Number.isFinite(raw.end) ? raw.end : null,
    wordLengths: wordLengths && wordLengths.length > 0 ? wordLengths : undefined,
  };
}

let sharedMediaClient: ReturnType<typeof createBrowserToeicMediaClient> | null = null;
function getMediaClient() {
  if (!sharedMediaClient) {
    sharedMediaClient = createBrowserToeicMediaClient();
  }
  return sharedMediaClient;
}

export function DictationRound({
  round,
  prompt,
  initialAnswer,
  submitted,
  disabled,
  reveal,
  onSubmit,
}: {
  round: number;
  prompt: DictationRoundPrompt;
  initialAnswer?: string | null;
  submitted: boolean;
  disabled: boolean;
  reveal?: RoundReveal | null;
  onSubmit: (transcript: string) => void;
}) {
  const [value, setValue] = useState(() => initialAnswer ?? '');
  const [lockedRound, setLockedRound] = useState<number | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(() =>
    /^https?:\/\//i.test(prompt.audioPath) ? prompt.audioPath : null,
  );
  const [audioLoading, setAudioLoading] = useState(
    () => !/^https?:\/\//i.test(prompt.audioPath),
  );
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lockedRoundRef = useRef<number | null>(null);
  const isComposingRef = useRef(false);

  const isRevealing = Boolean(reveal);
  const isLocked = disabled || submitted || isRevealing || lockedRound === round;

  // Resolve signed media URL for R2 storage paths via the existing TOEIC media signer
  const loadAudioUrl = useCallback(async () => {
    if (/^https?:\/\//i.test(prompt.audioPath)) {
      setAudioUrl(prompt.audioPath);
      setAudioLoading(false);
      setAudioError(null);
      return;
    }
    if (!prompt.testId) {
      setAudioLoading(false);
      setAudioError('Không tìm thấy nguồn âm thanh của câu này.');
      return;
    }
    setAudioLoading(true);
    setAudioError(null);
    try {
      const signed = await getMediaClient().get(prompt.testId, prompt.audioPath);
      setAudioUrl(signed.signedUrl);
    } catch {
      setAudioError('Không thể tải âm thanh. Bạn có thể bấm thử lại hoặc đợi hết lượt.');
    } finally {
      setAudioLoading(false);
    }
  }, [prompt.audioPath, prompt.testId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadAudioUrl();
    });
    return () => {
      active = false;
    };
  }, [loadAudioUrl]);

  const replayAudio = useCallback(() => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    try {
      el.currentTime = typeof prompt.start === 'number' && prompt.start >= 0 ? prompt.start : 0;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        void playPromise.catch(() => {
          // Autoplay may be blocked on some browsers until user taps Nghe lại
        });
      }
    } catch {
      // Ignore media playback errors in restricted environments
    }
  }, [audioUrl, prompt.start]);

  // Auto-play once when audio URL is ready & focus textarea
  useEffect(() => {
    if (!audioUrl || isLocked) return;
    const id = window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
      replayAudio();
    });
    return () => window.cancelAnimationFrame(id);
  }, [audioUrl, isLocked, replayAudio]);

  // Stop audio cleanly if segment end is reached
  const handleTimeUpdate = useCallback(() => {
    const el = audioRef.current;
    if (!el || typeof prompt.end !== 'number') return;
    if (el.currentTime >= prompt.end) {
      el.pause();
      setIsPlaying(false);
    }
  }, [prompt.end]);

  const handleSubmit = useCallback(() => {
    if (isComposingRef.current) return;
    if (isLocked || lockedRoundRef.current === round) return;
    const trimmed = value.trim();
    if (!trimmed) return;
    lockedRoundRef.current = round;
    setLockedRound(round);
    audioRef.current?.pause();
    onSubmit(trimmed);
  }, [isLocked, onSubmit, round, value]);

  // Plain Ctrl key replays audio anywhere in the round (matches Ảnh 1: "Ctrl: nghe lại · Enter: nộp")
  const replayRef = useRef(replayAudio);
  useEffect(() => {
    replayRef.current = replayAudio;
  }, [replayAudio]);

  // A standalone Control tap replays audio, but a Ctrl combo (Ctrl+Z, Ctrl+Backspace,
  // Ctrl+A — all common while editing the answer in the textarea below) must not. The
  // browser always fires a bare "Control" keydown before the combo's other key, so we
  // defer to Control's keyup and only replay if no other key was pressed while it was held.
  useEffect(() => {
    let comboUsed = false;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Control') {
        if (!event.repeat) comboUsed = false;
        return;
      }
      if (event.ctrlKey) comboUsed = true;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== 'Control') return;
      if (!comboUsed) {
        event.preventDefault();
        replayRef.current();
      }
      comboUsed = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Reveal word-level diff (Ảnh 2)
  const revealDiff = useMemo(() => {
    if (!reveal) return null;
    const variants = Array.isArray(reveal.answerKey)
      ? reveal.answerKey.map((v) => String(v ?? '')).filter(Boolean)
      : typeof reveal.answerKey === 'string'
        ? [reveal.answerKey]
        : [];
    const submittedText = typeof reveal.answer === 'string' ? reveal.answer : value;
    return {
      submittedText,
      evalResult: evaluateGameDictation(variants, submittedText),
    };
  }, [reveal, value]);

  if (isRevealing && revealDiff) {
    return (
      <div className="mt-5 space-y-3" data-dictation-reveal="true">
        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-2 text-lg font-extrabold leading-relaxed sm:text-xl">
          {revealDiff.evalResult.tokens.map((tok, idx) => (
            <span
              key={idx}
              data-diff-status={tok.status}
              className={
                tok.status === 'matched'
                  ? 'border-b-2 border-emerald-500 pb-0.5 text-emerald-600'
                  : 'border-b-2 border-rose-500 pb-0.5 text-rose-600'
              }
            >
              {tok.word}
            </span>
          ))}
        </p>
        <p className="text-xs font-semibold text-[#64748B]">
          {revealDiff.submittedText.trim()
            ? `Bạn gõ: “${revealDiff.submittedText.trim()}”`
            : 'Bạn chưa kịp gõ đáp án.'}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      {/* Hidden native audio element */}
      {audioUrl && (
        <audio
          data-learning-audio
          ref={audioRef}
          src={audioUrl}
          preload="auto"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onTimeUpdate={handleTimeUpdate}
          onError={() =>
            setAudioError('Không phát được clip âm thanh này. Nhấn Thử lại để tải lại.')
          }
        />
      )}

      {/* Replay Button + Shortcut Hint (Ảnh 1) */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={audioLoading || !audioUrl}
          onClick={replayAudio}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-60 ${
            isPlaying
              ? 'border-[#EC4899] bg-[#FFF1F2] text-[#9D174D]'
              : 'border-slate-200 bg-white text-[#1E293B] shadow-2xs hover:border-[#F9A8D4] hover:bg-[#FFF9FB]'
          }`}
        >
          {audioLoading ? (
            <LoaderCircle className="h-4 w-4 animate-spin text-[#EC4899]" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
          )}
          <span>{audioLoading ? 'Đang tải audio…' : 'Nghe lại'}</span>
        </button>

        <span className="text-xs font-medium text-[#64748B]">
          Ctrl: nghe lại · Enter: nộp
        </span>
      </div>

      {audioError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            {audioError}
          </span>
          <button
            type="button"
            onClick={() => void loadAudioUrl()}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-amber-900 shadow-2xs hover:bg-amber-100"
          >
            <RefreshCcw className="h-3 w-3" aria-hidden="true" />
            Thử lại
          </button>
        </div>
      )}

      {/* Dictation Textarea */}
      <textarea
        ref={textareaRef}
        rows={3}
        value={value}
        disabled={isLocked}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        onCompositionStart={() => {
          isComposingRef.current = true;
        }}
        onCompositionEnd={() => {
          isComposingRef.current = false;
        }}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            handleSubmit();
          }
        }}
        placeholder="Gõ câu bạn nghe được..."
        aria-label="Gõ câu tiếng Anh bạn nghe được"
        className="w-full resize-none rounded-2xl border-2 border-sky-400 bg-white px-4 py-3 text-base font-semibold text-[#1E293B] shadow-2xs transition placeholder:text-slate-400 focus-visible:border-[#EC4899] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]/30 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50"
      />

      {/* Dotted Word-Length Hint Strip (matches Ảnh 1) */}
      {prompt.wordLengths && prompt.wordLengths.length > 0 && (
        <div
          aria-label={`Câu có ${prompt.wordLengths.length} từ`}
          data-dictation-hints="true"
          className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50/90 px-3.5 py-2.5"
        >
          {prompt.wordLengths.map((len, idx) => (
            <span
              key={idx}
              data-dictation-word-hint={len}
              className="inline-flex items-center rounded-lg bg-slate-200/70 px-2.5 py-1 font-mono text-xs font-black tracking-widest text-slate-500"
            >
              {'•'.repeat(Math.min(12, len))}
            </span>
          ))}
        </div>
      )}

      {/* Submit Button */}
      <div>
        <button
          type="button"
          disabled={isLocked || !value.trim()}
          onClick={handleSubmit}
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-5 text-sm font-extrabold text-white shadow-sm transition hover:from-[#DB2777] hover:to-[#EC4899] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Nộp
        </button>
      </div>
    </div>
  );
}
