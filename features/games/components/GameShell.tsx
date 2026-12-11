'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useStudyTime } from '@/features/gamification/hooks/useStudyTime';
import { LearningSessionOutcome } from '@/features/gamification/components/LearningSessionOutcome';
import { useGameNavigationGuard } from '../hooks/useGameNavigationGuard';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  RefreshCcw,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { getGameCatalogEntry } from '../config/gameCatalog';
import {
  getGameState,
  leaveGameSession,
  startGameSolo,
  submitGameAnswer,
  type GameReviewRound,
  type GameSessionState,
} from '../services/gameSessionService';
import { parseQuizRoundPrompt, QuizRound } from '../quiz/QuizRound';
import {
  MatchingRound,
  normalizeMatchingAnswer,
  parseMatchingRoundPrompt,
  type MatchingPairs,
} from '../matching/MatchingRound';
import { BlastRound, parseBlastRoundPrompt } from '../blast/BlastRound';
import { parseRainRoundPrompt, RainRound } from '../rain/RainRound';
import {
  CollocationRound,
  parseCollocationRoundPrompt,
} from '../collocation/CollocationRound';
import { formatCompletedCollocation } from '../content/collocations';
import { GrammarRound, parseGrammarRoundPrompt } from '../grammar/GrammarRound';
import { formatCompletedGrammarSentence } from '../content/etsGrammar';
import { parseSentenceRoundPrompt, SentenceRound } from '../sentence/SentenceRound';
import { formatSentenceFromOrder } from '../content/etsSentences';
import { DictationRound, parseDictationRoundPrompt } from '../dictation/DictationRound';
import { evaluateGameDictation } from '../dictation/wordAccuracy';
import { createBrowserToeicMediaClient } from '@/features/toeic-tests/services/toeicMediaClient';
import type { RoundReveal } from '../types/reveal';

const SOUND_KEY = 'easytoeic.game.sfx';

function readStoredSfx(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== 'false';
  } catch {
    return true;
  }
}

// Reuses one AudioContext for the whole session instead of creating/closing one per
// round, which is wasteful and risks hitting the browser's concurrent-context limit
// on a long game (e.g. a 40-round Quiz).
function getSharedAudioContext(ref: { current: AudioContext | null }): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ref.current && ref.current.state !== 'closed') return ref.current;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ref.current = new AudioCtx();
    return ref.current;
  } catch {
    return null;
  }
}

function playFeedbackTone(ctx: AudioContext, isCorrect: boolean) {
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    if (isCorrect) {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.06);
    } else {
      osc.frequency.setValueAtTime(220, now);
    }
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  } catch {
    // Ignore Web Audio errors on restricted devices
  }
}

function getPromptHeadline(prompt?: Record<string, unknown>): string {
  if (!prompt) return '';
  if (typeof prompt.stem === 'string') return prompt.stem;
  if (typeof prompt.word === 'string') return prompt.word;
  if (typeof prompt.meaning === 'string') return prompt.meaning;
  if (typeof prompt.text === 'string') return prompt.text;
  return '';
}

function getPromptChoices(prompt?: Record<string, unknown>): string[] {
  if (!prompt) return [];
  const list = prompt.options ?? prompt.choices;
  if (!Array.isArray(list)) return [];
  return list.map((item) => String(item ?? ''));
}

function formatReviewAnswer(value: unknown, choices: string[]): string {
  if (value === null || value === undefined) return 'Chưa trả lời';
  if (typeof value === 'number' && choices[value] !== undefined) {
    return choices[value]!;
  }
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
    const unique = Array.from(new Set(value.map((item) => item.trim()).filter(Boolean)));
    if (unique.length > 0) return unique.join(' / ');
  }
  return JSON.stringify(value);
}

export function GameShell({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [state, setState] = useState<GameSessionState | null>(null);
  useStudyTime('game', state && !state.finishedAt && !state.left ? sessionId : null, 'unknown');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [matchingSaving, setMatchingSaving] = useState(false);
  const [textAnswer, setTextAnswer] = useState('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => readStoredSfx());
  const [exitOpen, setExitOpen] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all');
  const [drillOpen, setDrillOpen] = useState(false);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillPicked, setDrillPicked] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [pendingReveal, setPendingReveal] = useState<{
    frozenState: GameSessionState;
    outcome: RoundReveal;
    nextState: GameSessionState;
  } | null>(null);
  const isComposingRef = useRef(false);
  const lastRoundRef = useRef<number | null>(null);
  const lastReviewCountRef = useRef<number | null>(null);
  const stateRef = useRef<GameSessionState | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const revealTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  // Tracks the previous sessionId as state (not a ref) so the comparison below
  // can run during render without touching a ref's `.current` at render time.
  const [resetSessionId, setResetSessionId] = useState(sessionId);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
        audioCtxRef.current = null;
      }
    };
  }, []);

  // A new session reuses this component instance (same route pattern, no remount),
  // so every piece of per-session UI state must be reset explicitly. Resetting
  // state here follows React's documented "adjusting state on prop change"
  // pattern, so the stale state never paints for even one frame. Refs are reset
  // separately in an effect below, since refs may not be read or written during render.
  if (resetSessionId !== sessionId) {
    setResetSessionId(sessionId);
    setDrillOpen(false);
    setDrillIdx(0);
    setDrillPicked(null);
    setPendingReveal(null);
  }

  useEffect(() => {
    lastRoundRef.current = null;
    lastReviewCountRef.current = null;
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, [sessionId]);

  useEffect(() => {
    return () => {
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
      }
    };
  }, []);

  const syncState = useCallback(async () => {
    try {
      const next = await getGameState(sessionId);
      const serverMs = Date.parse(next.serverTime);
      if (Number.isFinite(serverMs)) {
        setClockOffsetMs(serverMs - Date.now());
      }
      // Clear any typed answer left over once the server advances to a new round
      // (e.g. after a timeout), so a stale draft isn't submitted for the wrong prompt.
      if (lastRoundRef.current !== null && lastRoundRef.current !== next.round) {
        setTextAnswer('');
      }
      // Hold finished round briefly in-card to reveal right/wrong highlights & points
      if (
        lastReviewCountRef.current !== null &&
        next.review.length > lastReviewCountRef.current
      ) {
        const latest = next.review[next.review.length - 1];
        const prevState = stateRef.current;
        if (latest) {
          if (soundEnabledRef.current) {
            const ctx = getSharedAudioContext(audioCtxRef);
            if (ctx) playFeedbackTone(ctx, latest.accuracy >= 1);
          }
          if (!latest.hidden && prevState && prevState.round === latest.round) {
            const outcome: RoundReveal = {
              round: latest.round,
              accuracy: latest.accuracy,
              points: Math.round(latest.points),
              answerKey: latest.answerKey,
              answer: latest.answer,
              timedOut: latest.answer === null || latest.answer === undefined,
            };
            lastReviewCountRef.current = next.review.length;
            lastRoundRef.current = next.round;
            setPendingReveal({ frozenState: prevState, outcome, nextState: next });
            setError(null);
            if (revealTimerRef.current !== null) {
              window.clearTimeout(revealTimerRef.current);
            }
            const holdMs =
              next.kind === 'dictation'
                ? 1800
                : next.kind === 'matching' || next.kind === 'sentence'
                  ? 1650
                  : 1200;
            revealTimerRef.current = window.setTimeout(() => {
              revealTimerRef.current = null;
              setPendingReveal(null);
              setState(next);
            }, holdMs);
            return;
          }
        }
      }
      lastReviewCountRef.current = next.review.length;
      lastRoundRef.current = next.round;
      setState(next);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tải trạng thái ván chơi.');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void syncState();
    });
    return () => {
      active = false;
    };
  }, [syncState]);

  const activeState = pendingReveal?.frozenState ?? state;
  const isFinished = Boolean(!pendingReveal && state && (state.finishedAt !== null || state.left));
  const leaveForNavigation = useCallback(() => leaveGameSession(sessionId), [sessionId]);
  useGameNavigationGuard(!isFinished && (state !== null || loading) ? leaveForNavigation : null);

  // Poll server state every 3s while active (paused during in-card reveal beat)
  useEffect(() => {
    if (!state || isFinished || pendingReveal) return;
    const pollId = window.setInterval(() => {
      void syncState();
    }, 3000);
    return () => window.clearInterval(pollId);
  }, [isFinished, pendingReveal, state, syncState]);

  // Smooth local countdown synced to server deadline (paused during reveal)
  useEffect(() => {
    if (!state || isFinished || pendingReveal || !state.deadline) return;
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(tickId);
  }, [isFinished, pendingReveal, state]);

  const game = useMemo(
    () => getGameCatalogEntry(activeState?.kind ?? 'grammar'),
    [activeState?.kind],
  );

  const startsAtMs = activeState?.startsAt ? Date.parse(activeState.startsAt) : null;
  const preGameCountdownSec = useMemo(() => {
    if (!startsAtMs || !Number.isFinite(startsAtMs) || isFinished || pendingReveal) return 0;
    const serverNow = nowMs + clockOffsetMs;
    return Math.max(0, Math.ceil((startsAtMs - serverNow) / 1000));
  }, [clockOffsetMs, isFinished, nowMs, pendingReveal, startsAtMs]);
  const isPreGameCountdown = preGameCountdownSec > 0 && activeState?.round === 1;

  // Preload Round 1 audio resources during the 5s pre-game countdown (Ảnh 7)
  useEffect(() => {
    if (!isPreGameCountdown || activeState?.kind !== 'dictation') return;
    const dp = parseDictationRoundPrompt(activeState.current?.prompt);
    if (!dp || !dp.testId || /^https?:\/\//i.test(dp.audioPath)) return;
    void createBrowserToeicMediaClient()
      .get(dp.testId, dp.audioPath)
      .catch(() => undefined);
  }, [activeState, isPreGameCountdown]);

  const deadlineMs = activeState?.deadline ? Date.parse(activeState.deadline) : null;
  const remainingSec = useMemo(() => {
    if (!deadlineMs || !Number.isFinite(deadlineMs)) return game.secondsPerRound;
    if (isPreGameCountdown) return game.secondsPerRound;
    const serverNow = nowMs + clockOffsetMs;
    return Math.min(game.secondsPerRound, Math.max(0, Math.ceil((deadlineMs - serverNow) / 1000)));
  }, [clockOffsetMs, deadlineMs, game.secondsPerRound, isPreGameCountdown, nowMs]);

  // Immediately resync with server when countdown hits 0s so timeout transitions feel instant
  useEffect(() => {
    if (!state || isFinished || pendingReveal || isPreGameCountdown || !deadlineMs || remainingSec > 0) return;
    const t1 = window.setTimeout(() => {
      void syncState();
    }, 150);
    const t2 = window.setTimeout(() => {
      void syncState();
    }, 1100);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [deadlineMs, isFinished, isPreGameCountdown, pendingReveal, remainingSec, state, syncState]);

  // Smooth 60fps GPU-composited countdown bar synced directly to server deadline
  // (freezes in place during reveal, or empties cleanly on timeout).
  useEffect(() => {
    const bar = progressBarRef.current;
    if (!bar || isFinished || isPreGameCountdown || !deadlineMs || game.secondsPerRound <= 0) return;
    if (pendingReveal) {
      if (pendingReveal.outcome.timedOut) {
        bar.style.transform = 'scaleX(0)';
      }
      return;
    }
    const totalMs = game.secondsPerRound * 1000;
    let rafId = 0;
    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      const ratio = Math.min(1, Math.max(0, (deadlineMs - serverNow) / totalMs));
      bar.style.transform = `scaleX(${ratio})`;
      if (ratio > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [clockOffsetMs, deadlineMs, game.secondsPerRound, isFinished, isPreGameCountdown, pendingReveal, activeState?.round]);

  const scoreSource = pendingReveal?.nextState ?? state;
  const runningScore = useMemo(() => {
    if (scoreSource?.result) return scoreSource.result.score;
    return Math.round((scoreSource?.review ?? []).reduce((sum, r) => sum + r.points, 0));
  }, [scoreSource]);

  const currentPrompt = activeState?.current?.prompt;
  const quizPrompt = useMemo(
    () => (activeState?.kind === 'quiz' ? parseQuizRoundPrompt(currentPrompt) : null),
    [currentPrompt, activeState?.kind],
  );
  const matchingPrompt = useMemo(
    () => (activeState?.kind === 'matching' ? parseMatchingRoundPrompt(currentPrompt) : null),
    [currentPrompt, activeState?.kind],
  );
  const blastPrompt = useMemo(
    () => (activeState?.kind === 'blast' ? parseBlastRoundPrompt(currentPrompt) : null),
    [currentPrompt, activeState?.kind],
  );
  const rainPrompt = useMemo(
    () => (activeState?.kind === 'rain' ? parseRainRoundPrompt(currentPrompt) : null),
    [currentPrompt, activeState?.kind],
  );
  const collocationPrompt = useMemo(
    () => (activeState?.kind === 'collocation' ? parseCollocationRoundPrompt(currentPrompt) : null),
    [currentPrompt, activeState?.kind],
  );
  const grammarPrompt = useMemo(
    () => (activeState?.kind === 'grammar' ? parseGrammarRoundPrompt(currentPrompt) : null),
    [currentPrompt, activeState?.kind],
  );
  const sentencePrompt = useMemo(
    () => (activeState?.kind === 'sentence' ? parseSentenceRoundPrompt(currentPrompt) : null),
    [currentPrompt, activeState?.kind],
  );
  const dictationPrompt = useMemo(
    () => (activeState?.kind === 'dictation' ? parseDictationRoundPrompt(currentPrompt) : null),
    [currentPrompt, activeState?.kind],
  );
  const choices = useMemo(() => getPromptChoices(currentPrompt), [currentPrompt]);
  const headline = getPromptHeadline(currentPrompt);
  const subMeaning =
    state?.current?.prompt &&
    typeof state.current.prompt.meaning === 'string' &&
    typeof state.current.prompt.stem === 'string'
      ? state.current.prompt.meaning
      : null;

  const handleSubmitAnswer = useCallback(
    async (answer: unknown) => {
      if (!state || isFinished || submitting || state.current?.submitted) return;
      setSubmitting(true);
      try {
        await submitGameAnswer({
          sessionId: state.id,
          round: state.round,
          answer,
          revision: (state.current?.revision ?? 0) + 1,
        });
        setTextAnswer('');
        await syncState();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Không thể gửi đáp án.');
      } finally {
        setSubmitting(false);
      }
    },
    [isFinished, state, submitting, syncState],
  );

  const handleSaveMatchingPairs = useCallback(
    async (pairs: MatchingPairs, revision: number, isComplete: boolean): Promise<boolean> => {
      if (!state || isFinished) return false;
      setMatchingSaving(true);
      try {
        await submitGameAnswer({
          sessionId: state.id,
          round: state.round,
          answer: pairs,
          revision,
        });
        if (isComplete) {
          await syncState();
        }
        return true;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Không thể lưu cặp nối.');
        return false;
      } finally {
        setMatchingSaving(false);
      }
    },
    [isFinished, state, syncState],
  );

  // Keyboard shortcuts 1-4 for generic 4-choice rounds (Quiz, Blast, Collocation, Grammar handle their own keys)
  useEffect(() => {
    if (
      !state ||
      isFinished ||
      pendingReveal ||
      state.kind === 'quiz' ||
      state.kind === 'blast' ||
      state.kind === 'collocation' ||
      state.kind === 'grammar' ||
      choices.length === 0 ||
      state.current?.submitted ||
      submitting
    ) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      const idx = Number(event.key) - 1;
      if (idx >= 0 && idx < choices.length) {
        event.preventDefault();
        void handleSubmitAnswer(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [choices.length, handleSubmitAnswer, isFinished, pendingReveal, state, submitting]);

  // Escape closes the exit-confirmation dialog, matching GameSetupModal's behavior.
  useEffect(() => {
    if (!exitOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !exiting) setExitOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitOpen, exiting]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleConfirmExit = async () => {
    setExiting(true);
    try {
      await leaveGameSession(sessionId);
    } catch {
      // Navigate back even if session already finished
    } finally {
      setExiting(false);
      router.push('/app/games');
    }
  };

  const handlePlayAgain = async () => {
    if (!state || replaying) return;
    setReplaying(true);
    setError(null);
    try {
      const nextId = await startGameSolo({
        kind: state.kind,
        scope: state.scope,
        length: state.length,
        requestId: crypto.randomUUID(),
      });
      router.push(`/app/games/play/${nextId}`);
      setReplaying(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tạo ván mới lúc này.');
      setReplaying(false);
    }
  };

  const wrongRounds = useMemo<GameReviewRound[]>(
    () => (state?.review ?? []).filter((r) => r.accuracy < 1),
    [state?.review],
  );

  const visibleReview = reviewFilter === 'wrong' ? wrongRounds : (state?.review ?? []);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-5 py-4 text-sm font-bold text-ink-2 shadow-xs" role="status">
          <LoaderCircle className="h-5 w-5 animate-spin text-accent-text" aria-hidden="true" />
          Đang vào ván chơi…
        </div>
      </main>
    );
  }

  if (error && !state) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <section role="alert" className="w-full max-w-md rounded-3xl border border-rose-fg/30 bg-surface p-6 text-center shadow-xs">
          <AlertTriangle className="mx-auto h-9 w-9 text-rose-fg" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-extrabold text-ink">Không thể mở ván chơi</h1>
          <p className="mt-1.5 text-sm text-ink-2">{error}</p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void syncState();
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-4 text-xs font-extrabold text-accent-text"
            >
              <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Thử lại
            </button>
            <Link
              href="/app/games"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-extrabold text-on-accent"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Về sảnh Game
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (!state) return null;

  return (
    <main
      id="main-content"
      className="min-h-screen overflow-x-hidden bg-gradient-to-b from-canvas-2 via-canvas to-tint px-4 py-6 sm:px-6"
    >
      <div className="mx-auto max-w-2xl space-y-4">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3">
          {isFinished ? (
            <Link
              href="/app/games"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-accent-text shadow-2xs hover:bg-tint"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Game
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setExitOpen(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-accent-text shadow-2xs hover:bg-tint"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Game
            </button>
          )}

          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={!soundEnabled}
            aria-label={soundEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-accent-text shadow-2xs hover:bg-tint"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-ink-3" aria-hidden="true" />
            )}
          </button>
        </header>

        {/* Session Status Strip */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5 shadow-2xs">
          <span className="text-xs font-extrabold text-ink">
            {state.mode === 'solo' ? 'Tự luyện' : state.mode === 'quick' ? 'So tài' : 'Phòng bạn bè'} ·{' '}
            <span className="text-accent-text">{game.title}</span>
          </span>
          <span className="text-xs font-black tabular-nums text-accent-text">
            {runningScore} điểm
          </span>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-fg/30 bg-rose-bg px-4 py-2.5 text-xs font-bold text-rose-fg">
            {error}
          </div>
        )}

        {/* Active Round OR 5s Pre-Game Countdown (Ảnh 7) OR Results Screen */}
        {!isFinished && activeState && isPreGameCountdown ? (
          <section
            aria-label="Đếm ngược chuẩn bị vào ván"
            data-pregame-countdown="true"
            className="rounded-3xl border border-line bg-surface px-6 py-10 text-center shadow-[0_10px_28px_rgba(236,72,153,0.09)]"
          >
            <p className="text-xs font-bold text-ink-2 sm:text-sm">
              {game.title} ·{' '}
              {activeState.mode === 'solo'
                ? 'tự luyện'
                : `${activeState.players?.length ?? 2} người chơi`}
            </p>
            <p
              aria-live="assertive"
              className="mt-3 text-6xl font-black tabular-nums text-accent-text sm:text-7xl"
            >
              {preGameCountdownSec}
            </p>
            <p className="mt-4 text-xs font-semibold text-ink-2 sm:text-sm">
              {activeState.kind === 'dictation'
                ? `Ctrl nghe lại · Enter để nộp · ${game.secondsPerRound} giây mỗi câu · càng nhanh càng nhiều điểm`
                : activeState.kind === 'rain'
                  ? `Gõ từ tiếng Anh rồi nhấn Enter · ${game.secondsPerRound} giây mỗi từ · càng nhanh càng nhiều điểm`
                  : activeState.kind === 'matching'
                    ? `Chạm ghép 4 cặp từ – nghĩa · ${game.secondsPerRound} giây mỗi lượt · càng nhanh càng nhiều điểm`
                    : activeState.kind === 'sentence'
                      ? `Chạm các mảnh theo đúng thứ tự · ${game.secondsPerRound} giây mỗi câu · càng nhanh càng nhiều điểm`
                      : `Phím 1–4 để chọn nhanh · ${game.secondsPerRound} giây mỗi câu · càng nhanh càng nhiều điểm`}
            </p>
          </section>
        ) : !isFinished && activeState ? (
          <>
            {/* Live Multiplayer Scoreboard Strip when 2+ players */}
            {activeState.players && activeState.players.length > 1 && (
              <div
                aria-label="Bảng điểm trực tiếp"
                className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface/95 px-3.5 py-2 shadow-2xs"
              >
                {activeState.players.map((p, idx) => (
                  <span
                    key={p.userId}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold ${
                      p.isMe
                        ? 'border-accent bg-tint text-accent-text'
                        : 'border-line bg-canvas-2 text-ink'
                    } ${p.left ? 'opacity-50 line-through' : ''}`}
                  >
                    <span className="text-[10px] font-black text-ink-3">#{idx + 1}</span>
                    <span className="max-w-[96px] truncate">{p.isMe ? 'Bạn' : p.displayName}</span>
                    <span className="font-black tabular-nums text-accent-text">{p.score}</span>
                  </span>
                ))}
              </div>
            )}
            <section
            aria-label="Lượt chơi hiện tại"
            className={`rounded-3xl border bg-surface p-5 transition-colors duration-200 sm:p-6 ${
              pendingReveal
                ? pendingReveal.outcome.accuracy >= 1 ||
                  (activeState.kind === 'dictation' && pendingReveal.outcome.accuracy >= 0.8)
                  ? 'border-ok-text shadow-[0_10px_28px_rgba(16,185,129,0.12)]'
                  : 'border-rose-fg shadow-[0_10px_28px_rgba(244,63,94,0.12)]'
                : 'border-line shadow-[0_10px_28px_rgba(236,72,153,0.09)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-ink-2">
              <span>
                {activeState.kind === 'quiz' || activeState.kind === 'blast' || activeState.kind === 'rain'
                  ? 'Từ'
                  : activeState.kind === 'matching'
                    ? 'Lượt'
                    : 'Câu'}{' '}
                {activeState.round}/{activeState.length}
                {activeState.kind === 'dictation' && dictationPrompt?.wordLengths?.length
                  ? ` · ${dictationPrompt.wordLengths.length} từ`
                  : ''}{' '}
                · {game.roundHint}
              </span>
              {pendingReveal ? (
                <span
                  role="status"
                  aria-live="polite"
                  data-reveal-badge="true"
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums ${
                    pendingReveal.outcome.accuracy >= 1 ||
                    (activeState.kind === 'dictation' && pendingReveal.outcome.accuracy >= 0.8)
                      ? 'bg-ok-bg text-ok-text'
                      : pendingReveal.outcome.accuracy > 0
                        ? 'bg-no-bg text-no-text'
                        : 'bg-rose-bg text-rose-fg'
                  }`}
                >
                  {activeState.kind === 'dictation' ? (
                    pendingReveal.outcome.accuracy >= 0.8 ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {Math.round(pendingReveal.outcome.accuracy * 100)}% · +{pendingReveal.outcome.points}
                      </>
                    ) : (
                      <>
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        {Math.round(pendingReveal.outcome.accuracy * 100)}% · +{pendingReveal.outcome.points}
                      </>
                    )
                  ) : pendingReveal.outcome.accuracy >= 1 ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      +{pendingReveal.outcome.points}
                    </>
                  ) : pendingReveal.outcome.accuracy > 0 ? (
                    <>+{pendingReveal.outcome.points}</>
                  ) : activeState.kind === 'rain' && pendingReveal.outcome.timedOut ? (
                    'Hết giờ'
                  ) : activeState.kind === 'blast' ? (
                    <>
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Trượt
                    </>
                  ) : (
                    <>
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      0
                    </>
                  )}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-extrabold tabular-nums text-accent-text">
                  <Clock3 className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                  {remainingSec}s
                </span>
              )}
            </div>

            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-tint">
              <div
                ref={progressBarRef}
                className="h-full origin-left rounded-full bg-accent will-change-transform"
                style={{ transform: 'scaleX(1)' }}
              />
            </div>

            {activeState.current?.hidden ? (
              <div className="mt-6 rounded-2xl border border-dashed border-line bg-canvas-2 p-6 text-center text-sm text-ink-2">
                Lượt này đã bị ẩn khỏi kho chung. Lượt sẽ tự qua khi hết {remainingSec}s, không ảnh hưởng điểm các lượt khác.
              </div>
            ) : activeState.kind === 'quiz' && quizPrompt ? (
              <QuizRound
                round={activeState.round}
                prompt={quizPrompt}
                selectedIndex={typeof activeState.current?.answer === 'number' ? activeState.current.answer : null}
                submitted={Boolean(activeState.current?.submitted)}
                disabled={submitting || Boolean(pendingReveal)}
                reveal={pendingReveal?.outcome ?? null}
                onSubmit={(idx) => void handleSubmitAnswer(idx)}
              />
            ) : activeState.kind === 'matching' && matchingPrompt ? (
              <MatchingRound
                key={`${activeState.id}-${activeState.round}`}
                round={activeState.round}
                prompt={matchingPrompt}
                initialPairs={normalizeMatchingAnswer(activeState.current?.answer)}
                initialRevision={activeState.current?.revision ?? 0}
                submitted={Boolean(activeState.current?.submitted) || Boolean(pendingReveal)}
                saving={matchingSaving}
                reveal={pendingReveal?.outcome ?? null}
                onSavePairs={(pairs, rev, isComplete) =>
                  handleSaveMatchingPairs(pairs, rev, isComplete)
                }
              />
            ) : activeState.kind === 'blast' && blastPrompt ? (
              <BlastRound
                key={`${activeState.id}-${activeState.round}`}
                round={activeState.round}
                prompt={blastPrompt}
                selectedIndex={typeof activeState.current?.answer === 'number' ? activeState.current.answer : null}
                submitted={Boolean(activeState.current?.submitted)}
                disabled={submitting || Boolean(pendingReveal)}
                durationSec={game.secondsPerRound}
                reveal={pendingReveal?.outcome ?? null}
                onShoot={(idx) => void handleSubmitAnswer(idx)}
              />
            ) : activeState.kind === 'rain' && rainPrompt ? (
              <RainRound
                key={`${activeState.id}-${activeState.round}`}
                round={activeState.round}
                prompt={rainPrompt}
                deadlineMs={deadlineMs}
                clockOffsetMs={clockOffsetMs}
                durationSec={game.secondsPerRound}
                submitted={Boolean(activeState.current?.submitted)}
                disabled={submitting || Boolean(pendingReveal)}
                initialAnswer={typeof activeState.current?.answer === 'string' ? activeState.current.answer : null}
                reveal={pendingReveal?.outcome ?? null}
                onSubmit={(typed) => void handleSubmitAnswer(typed)}
              />
            ) : activeState.kind === 'collocation' && collocationPrompt ? (
              <CollocationRound
                key={`${activeState.id}-${activeState.round}`}
                round={activeState.round}
                prompt={collocationPrompt}
                selectedIndex={typeof activeState.current?.answer === 'number' ? activeState.current.answer : null}
                submitted={Boolean(activeState.current?.submitted)}
                disabled={submitting || Boolean(pendingReveal)}
                reveal={pendingReveal?.outcome ?? null}
                onSubmit={(idx) => void handleSubmitAnswer(idx)}
              />
            ) : activeState.kind === 'grammar' && grammarPrompt ? (
              <GrammarRound
                key={`${activeState.id}-${activeState.round}`}
                round={activeState.round}
                prompt={grammarPrompt}
                selectedIndex={typeof activeState.current?.answer === 'number' ? activeState.current.answer : null}
                submitted={Boolean(activeState.current?.submitted)}
                disabled={submitting || Boolean(pendingReveal)}
                reveal={pendingReveal?.outcome ?? null}
                onSubmit={(idx) => void handleSubmitAnswer(idx)}
              />
            ) : activeState.kind === 'sentence' && sentencePrompt ? (
              <SentenceRound
                key={`${activeState.id}-${activeState.round}`}
                round={activeState.round}
                prompt={sentencePrompt}
                initialOrder={Array.isArray(activeState.current?.answer) ? (activeState.current.answer as number[]) : undefined}
                submitted={Boolean(activeState.current?.submitted)}
                disabled={submitting || Boolean(pendingReveal)}
                reveal={pendingReveal?.outcome ?? null}
                onSubmit={(order) => void handleSubmitAnswer(order)}
              />
            ) : activeState.kind === 'dictation' && dictationPrompt ? (
              <DictationRound
                key={`${activeState.id}-${activeState.round}`}
                round={activeState.round}
                prompt={dictationPrompt}
                initialAnswer={typeof activeState.current?.answer === 'string' ? activeState.current.answer : null}
                submitted={Boolean(activeState.current?.submitted)}
                disabled={submitting || Boolean(pendingReveal)}
                reveal={pendingReveal?.outcome ?? null}
                onSubmit={(transcript) => void handleSubmitAnswer(transcript)}
              />
            ) : (
              <div className="mt-6 space-y-5">
                <div className="text-center">
                  <p className="text-lg font-extrabold leading-8 text-ink sm:text-xl">
                    {headline || 'Đang chuẩn bị câu hỏi…'}
                  </p>
                  {subMeaning && (
                    <p className="mt-1 text-sm font-medium text-ink-2">“{subMeaning}”</p>
                  )}
                </div>

                {choices.length > 0 ? (
                  <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label="Các lựa chọn">
                    {choices.map((choice, idx) => {
                      const isPicked = state.current?.answer === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={submitting || Boolean(state.current?.submitted)}
                          onClick={() => void handleSubmitAnswer(idx)}
                          className={`flex min-h-12 items-center gap-3 rounded-2xl border px-4 py-2.5 text-left text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed ${
                            isPicked
                              ? 'border-accent bg-tint text-accent-text'
                              : 'border-line bg-canvas text-ink hover:border-accent/50 hover:bg-canvas-2'
                          }`}
                        >
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line bg-surface text-xs font-extrabold text-accent-text">
                            {idx + 1}
                          </span>
                          <span className="min-w-0 flex-1 break-words">{choice}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (isComposingRef.current || !textAnswer.trim()) return;
                      void handleSubmitAnswer(textAnswer.trim());
                    }}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      value={textAnswer}
                      disabled={submitting || Boolean(state.current?.submitted)}
                      onCompositionStart={() => {
                        isComposingRef.current = true;
                      }}
                      onCompositionEnd={() => {
                        isComposingRef.current = false;
                      }}
                      onChange={(e) => setTextAnswer(e.target.value)}
                      placeholder="Nhập câu trả lời của bạn…"
                      aria-label="Nhập câu trả lời"
                      className="min-h-11 flex-1 rounded-2xl border border-line bg-canvas-2 px-4 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !textAnswer.trim() || Boolean(state.current?.submitted)}
                      className="min-h-11 rounded-2xl bg-accent px-5 text-sm font-extrabold text-on-accent shadow-xs transition hover:bg-accent disabled:opacity-50"
                    >
                      Nộp
                    </button>
                  </form>
                )}
              </div>
            )}
          </section>
          </>
        ) : (
          /* Shared Results View */
          <section aria-label="Kết quả ván chơi" className="space-y-4">
            <div className="rounded-3xl border border-line bg-surface p-6 text-center shadow-[0_10px_28px_rgba(236,72,153,0.1)]">
              <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-on-accent shadow-sm">
                <Award className="h-7 w-7" aria-hidden="true" />
              </span>
              <h1 className="mt-3 text-2xl font-black text-ink">
                {state.result?.status === 'abandoned' ? 'Bạn đã rời ván' : 'Hoàn thành ván chơi!'}
              </h1>
              <p className="mt-1 text-xs font-semibold text-ink-2">
                {game.title} · {state.length} {game.unitLabel}
              </p>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-line bg-canvas-2 p-3">
                  <p className="text-[11px] font-bold text-accent-text/80">Tổng điểm</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-accent-text">
                    {state.result?.score ?? runningScore}
                  </p>
                </div>
                <div className="rounded-2xl border border-ok-text/30 bg-ok-bg/70 p-3">
                  <p className="text-[11px] font-bold text-ok-text/80">Số câu đúng</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-ok-text">
                    {state.result?.correct ?? 0}/{state.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-rose-fg/30 bg-rose-bg/70 p-3">
                  <p className="text-[11px] font-bold text-rose-fg/80">Cần ôn lại</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-rose-fg">
                    {wrongRounds.length}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={replaying}
                  onClick={() => void handlePlayAgain()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-accent px-5 text-sm font-extrabold text-on-accent shadow-sm transition hover:bg-accent disabled:opacity-50"
                >
                  {replaying ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Chơi ván mới
                </button>
                {wrongRounds.some((r) => !r.hidden && getPromptChoices(r.prompt).length === 4) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrillOpen((open) => !open);
                      setDrillIdx(0);
                      setDrillPicked(null);
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-rose-fg/30 bg-rose-bg px-5 text-sm font-extrabold text-rose-fg"
                  >
                    {drillOpen ? 'Đóng ôn câu sai' : `Ôn lại ${wrongRounds.length} câu sai (0 điểm)`}
                  </button>
                )}
                <Link
                  href="/app/games"
                  className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-canvas-2 px-5 text-sm font-bold text-accent-text hover:bg-tint"
                >
                  Về sảnh Game
                </Link>
              </div>
            </div>

            <LearningSessionOutcome kind="game" reference={sessionId} />

            {/* Zero-point inline wrong-round drill (does not create a scored session) */}
            {drillOpen && (() => {
              const drillable = wrongRounds.filter((r) => !r.hidden && getPromptChoices(r.prompt).length === 4);
              const currentDrill = drillable[drillIdx];
              if (!currentDrill) return null;
              const drillChoices = getPromptChoices(currentDrill.prompt);
              const correctIdx = typeof currentDrill.answerKey === 'number' ? currentDrill.answerKey : -1;
              return (
                <div
                  aria-label="Ôn lại câu sai không tính điểm"
                  className="rounded-3xl border border-rose-fg/30 bg-surface p-5 shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="rounded-full bg-rose-bg px-3 py-1 font-extrabold text-rose-fg">
                      Ôn tập câu sai · {drillIdx + 1}/{drillable.length} (không cộng điểm)
                    </span>
                    <button
                      type="button"
                      onClick={() => setDrillOpen(false)}
                      className="font-bold text-ink-2 hover:text-accent-text"
                    >
                      Đóng
                    </button>
                  </div>
                  <p className="text-center text-lg font-black text-ink">
                    {getPromptHeadline(currentDrill.prompt)}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {drillChoices.map((opt, idx) => {
                      const revealed = drillPicked !== null;
                      const isCorrect = idx === correctIdx;
                      const isWrongPick = revealed && drillPicked === idx && !isCorrect;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={revealed}
                          onClick={() => setDrillPicked(idx)}
                          className={`rounded-2xl border px-3.5 py-2.5 text-left text-xs font-bold transition ${
                            revealed && isCorrect
                              ? 'border-ok-text bg-ok-bg text-ok-text'
                              : isWrongPick
                                ? 'border-rose-fg bg-rose-bg text-rose-fg'
                                : 'border-line bg-canvas text-ink hover:border-accent/50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {drillPicked !== null && (
                    <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                      <span className={drillPicked === correctIdx ? 'font-extrabold text-ok-text' : 'font-extrabold text-rose-fg'}>
                        {drillPicked === correctIdx ? '✓ Chính xác!' : `✕ Đáp án đúng: ${drillChoices[correctIdx] ?? ''}`}
                      </span>
                      {drillIdx + 1 < drillable.length ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDrillIdx((i) => i + 1);
                            setDrillPicked(null);
                          }}
                          className="rounded-xl bg-accent px-3.5 py-1.5 font-extrabold text-on-accent hover:bg-accent-hover"
                        >
                          Câu tiếp theo
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDrillOpen(false)}
                          className="rounded-xl bg-ok-text px-3.5 py-1.5 font-extrabold text-on-accent hover:bg-ok-text/90"
                        >
                          Hoàn tất ôn tập
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Review Breakdown */}
            <div className="rounded-3xl border border-line bg-surface p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <h2 className="text-sm font-extrabold text-ink">
                  Xem lại chi tiết ({state.review.length} lượt)
                </h2>
                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    aria-pressed={reviewFilter === 'all'}
                    onClick={() => setReviewFilter('all')}
                    className={`rounded-xl px-3 py-1.5 font-bold ${
                      reviewFilter === 'all'
                        ? 'bg-tint text-accent-text'
                        : 'text-ink-2 hover:bg-canvas-2'
                    }`}
                  >
                    Tất cả ({state.review.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={reviewFilter === 'wrong'}
                    onClick={() => setReviewFilter('wrong')}
                    className={`rounded-xl px-3 py-1.5 font-bold ${
                      reviewFilter === 'wrong'
                        ? 'bg-rose-bg text-rose-fg'
                        : 'text-ink-2 hover:bg-canvas-2'
                    }`}
                  >
                    Câu sai ({wrongRounds.length})
                  </button>
                </div>
              </div>

              {visibleReview.length === 0 ? (
                <p className="py-6 text-center text-xs font-semibold text-ok-text">
                  Tuyệt vời! Không có câu sai nào trong ván này.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {visibleReview.map((item) => {
                    const itemChoices = getPromptChoices(item.prompt);
                    const isPerfect = item.accuracy >= 1;
                    return (
                      <li
                        key={item.round}
                        className={`rounded-2xl border p-3.5 text-xs ${
                          isPerfect
                            ? 'border-ok-text/80 bg-ok-bg/40'
                            : 'border-rose-fg/80 bg-rose-bg/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-ink">
                            {isPerfect ? (
                              <CheckCircle2 className="h-4 w-4 text-ok-text" aria-hidden="true" />
                            ) : (
                              <XCircle className="h-4 w-4 text-rose-fg" aria-hidden="true" />
                            )}
                            Câu {item.round}
                          </span>
                          <span className="font-extrabold tabular-nums text-accent-text">
                            +{Math.round(item.points)} điểm
                          </span>
                        </div>
                        {item.hidden ? (
                          <p className="mt-1.5 italic text-ink-2">
                            Nội dung câu này đã được ẩn khỏi kho chung vì lý do riêng tư.
                          </p>
                        ) : state.kind === 'matching' && parseMatchingRoundPrompt(item.prompt) ? (
                          (() => {
                            const mp = parseMatchingRoundPrompt(item.prompt)!;
                            const userPairs = normalizeMatchingAnswer(item.answer);
                            const keyPairs = normalizeMatchingAnswer(item.answerKey);
                            return (
                              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                                {mp.left.map((word, idx) => {
                                  const pickedIdx = userPairs[idx];
                                  const correctIdx = keyPairs[idx];
                                  const ok = pickedIdx !== null && pickedIdx === correctIdx;
                                  return (
                                    <div
                                      key={idx}
                                      className={`rounded-xl border px-2.5 py-1.5 ${
                                        ok
                                          ? 'border-ok-text/30 bg-surface/80 text-ok-text'
                                          : 'border-rose-fg/30 bg-surface/80 text-rose-fg'
                                      }`}
                                    >
                                      <span className="font-extrabold">{word}</span>
                                      {' → '}
                                      <span className="font-semibold">
                                        {correctIdx !== null ? mp.right[correctIdx] : '—'}
                                      </span>
                                      {!ok && (
                                        <span className="block text-[10px] text-rose-fg">
                                          Bạn nối: {pickedIdx !== null ? mp.right[pickedIdx] : 'Chưa nối'}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()
                        ) : state.kind === 'collocation' && parseCollocationRoundPrompt(item.prompt) ? (
                          (() => {
                            const cp = parseCollocationRoundPrompt(item.prompt)!;
                            const correctWord =
                              typeof item.answerKey === 'number' ? cp.options[item.answerKey] ?? '' : '';
                            const completed = formatCompletedCollocation(cp.stem, correctWord);
                            return (
                              <>
                                <p className="mt-1.5 font-extrabold text-ink">{completed}</p>
                                <p className="mt-0.5 text-ink-2">“{cp.meaning}”</p>
                                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
                                  <span>
                                    Bạn chọn:{' '}
                                    <strong className="text-ink">
                                      {formatReviewAnswer(item.answer, [...cp.options])}
                                    </strong>
                                  </span>
                                  <span>
                                    Đáp án đúng:{' '}
                                    <strong className="text-ok-text">{correctWord}</strong>
                                  </span>
                                </div>
                              </>
                            );
                          })()
                        ) : state.kind === 'grammar' && parseGrammarRoundPrompt(item.prompt) ? (
                          (() => {
                            const gp = parseGrammarRoundPrompt(item.prompt)!;
                            const correctWord =
                              typeof item.answerKey === 'number' ? gp.options[item.answerKey] ?? '' : '';
                            const completed = formatCompletedGrammarSentence(gp.stem, correctWord);
                            return (
                              <>
                                <p className="mt-1.5 font-bold text-ink">{completed}</p>
                                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
                                  <span>
                                    Bạn chọn:{' '}
                                    <strong className="text-ink">
                                      {formatReviewAnswer(item.answer, [...gp.options])}
                                    </strong>
                                  </span>
                                  <span>
                                    Đáp án đúng:{' '}
                                    <strong className="text-ok-text">{correctWord}</strong>
                                  </span>
                                </div>
                                {item.explanation && (
                                  <p className="mt-1.5 rounded-xl bg-surface/80 px-2.5 py-1.5 text-[11px] leading-5 text-ink">
                                    {item.explanation}
                                  </p>
                                )}
                              </>
                            );
                          })()
                        ) : state.kind === 'sentence' && parseSentenceRoundPrompt(item.prompt) ? (
                          (() => {
                            const sp = parseSentenceRoundPrompt(item.prompt)!;
                            const firstValid =
                              Array.isArray(item.answerKey) && Array.isArray(item.answerKey[0])
                                ? (item.answerKey[0] as number[])
                                : [];
                            const userOrder = Array.isArray(item.answer)
                              ? (item.answer as number[])
                              : [];
                            const correctText = formatSentenceFromOrder(sp.chunks, firstValid);
                            const userText =
                              userOrder.length > 0
                                ? formatSentenceFromOrder(sp.chunks, userOrder)
                                : 'Chưa nộp';
                            return (
                              <>
                                <p className="mt-1.5 font-extrabold text-ok-text">{correctText}</p>
                                {sp.meaning && (
                                  <p className="mt-0.5 italic text-ink-2">“{sp.meaning}”</p>
                                )}
                                {!isPerfect && (
                                  <p className="mt-1 text-ink-2">
                                    Bạn xếp:{' '}
                                    <strong className="text-rose-fg">{userText}</strong>
                                  </p>
                                )}
                              </>
                            );
                          })()
                        ) : state.kind === 'dictation' ? (
                          (() => {
                            const variants = Array.isArray(item.answerKey)
                              ? item.answerKey.map((v) => String(v ?? '')).filter(Boolean)
                              : typeof item.answerKey === 'string'
                                ? [item.answerKey]
                                : [];
                            const typed = typeof item.answer === 'string' ? item.answer : '';
                            const diff = evaluateGameDictation(variants, typed);
                            return (
                              <>
                                <p className="mt-1.5 flex flex-wrap gap-x-1 gap-y-1 font-extrabold">
                                  {diff.tokens.map((tok, idx) => (
                                    <span
                                      key={idx}
                                      className={
                                        tok.status === 'matched'
                                          ? 'text-ok-text'
                                          : 'underline decoration-rose-fg text-rose-fg'
                                      }
                                    >
                                      {tok.word}
                                    </span>
                                  ))}
                                </p>
                                <p className="mt-1 text-ink-2">
                                  Bạn gõ:{' '}
                                  <strong className="text-ink">
                                    {typed.trim() || 'Chưa trả lời'}
                                  </strong>{' '}
                                  ({Math.round(item.accuracy * 100)}%)
                                </p>
                                {diff.extraWords.length > 0 && (
                                  <p className="mt-0.5 text-[11px] text-no-text">
                                    Từ thừa/sai: {diff.extraWords.join(', ')}
                                  </p>
                                )}
                              </>
                            );
                          })()
                        ) : (
                          <div className="mt-2 space-y-1">
                            <p className="font-bold text-ink">
                              {getPromptHeadline(item.prompt)}
                            </p>
                            <p className="text-ink-2">
                              Bạn chọn:{' '}
                              <span className={isPerfect ? 'font-bold text-ok-text' : 'font-bold text-rose-fg'}>
                                {formatReviewAnswer(item.answer, itemChoices)}
                              </span>
                              {!isPerfect && (
                                <>
                                  {' '}· Đáp án đúng:{' '}
                                  <span className="font-bold text-ok-text">
                                    {formatReviewAnswer(item.answerKey, itemChoices)}
                                  </span>
                                </>
                              )}
                            </p>
                            {item.explanation && (
                              <p className="mt-1 rounded-xl bg-surface/80 p-2.5 text-ink-2 leading-5">
                                {item.explanation}
                              </p>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Exit Confirmation Dialog */}
      {exitOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onMouseDown={() => {
            if (!exiting) setExitOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận rời ván"
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-line bg-surface p-5 shadow-2xl"
          >
            <h2 className="text-base font-extrabold text-ink">Rời ván chơi hiện tại?</h2>
            <p className="mt-1.5 text-xs leading-5 text-ink-2">
              Nếu rời trước khi xong, ván này sẽ được ghi là bỏ dở và không cộng điểm vào bảng tuần.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={exiting}
                onClick={() => setExitOpen(false)}
                className="min-h-9 rounded-xl border border-line bg-surface px-4 text-xs font-bold text-ink-2"
              >
                Chơi tiếp
              </button>
              <button
                type="button"
                disabled={exiting}
                onClick={() => void handleConfirmExit()}
                className="min-h-9 rounded-xl bg-rose-fg px-4 text-xs font-extrabold text-on-accent hover:bg-rose-fg/90 disabled:opacity-50"
              >
                {exiting ? 'Đang thoát…' : 'Rời ván'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
