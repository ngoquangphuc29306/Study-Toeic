import { useId } from 'react';
import { CheckCircle2, Clock3, Flame, Home, Play, RotateCcw, Sparkles, Target, XCircle } from 'lucide-react';
import { Pip } from '@/components/mascot/Pip';
import type { SynonymPracticeResult } from '../types';

interface SynonymPracticeResultsProps {
  result: SynonymPracticeResult;
  onRetryIncorrect: () => void;
  onNewSession: () => void;
  onHome: () => void;
  hasIncorrect: boolean;
  retryAvailable?: boolean;
  retryUnavailableReason?: string;
}

export function SynonymPracticeResults({
  result,
  onRetryIncorrect,
  onNewSession,
  onHome,
  hasIncorrect,
  retryAvailable = true,
  retryUnavailableReason,
}: SynonymPracticeResultsProps) {
  const retryReasonId = useId();
  const showRetryReason = hasIncorrect && !retryAvailable && Boolean(retryUnavailableReason);
  const minutes = Math.floor(result.elapsedSeconds / 60);
  const seconds = result.elapsedSeconds % 60;
  const modeLabels = {
    'multiple-choice': 'Chọn đáp án',
    matching: 'Nối cặp',
    'select-all': 'Chọn tất cả',
    typing: 'Gõ đáp án',
  } as const;

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      {/* Sakura Celebration Banner + 3D Mascot */}
      <div className="relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-[#FFF4F8] via-[#FCE7F3]/80 to-[#FFF9FB] p-6 shadow-[0_14px_36px_rgba(236,72,153,0.12)] dark:from-[#241623] dark:via-[#2E1A2D] dark:to-[#1C121D] sm:p-8">
        <div className="relative z-10 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <div className="shrink-0">
            <Pip mood={result.scorePercentage >= 80 ? 'cheer' : 'happy'} className="h-40 w-32" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-[11px] font-extrabold text-accent-text">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {modeLabels[result.mode]}
            </span>
            <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">
              Hoàn thành phiên ôn tập
            </h1>
            <p className="text-xs font-medium text-ink-2 sm:text-sm">
              {modeLabels[result.mode]} đã hoàn tất. Đây là kết quả chi tiết của bạn.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-line bg-surface/95 p-3.5 text-left shadow-2xs">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-ok-bg text-ok-text">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="mt-2 block text-[11px] font-bold text-ink-2">Số câu đúng</span>
            <span className="text-lg font-black tabular-nums text-ink">
              {result.correctAnswers} / {result.totalQuestions}
            </span>
          </div>
          <div className="rounded-2xl border border-line bg-surface/95 p-3.5 text-left shadow-2xs">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-tint text-accent-text">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="mt-2 block text-[11px] font-bold text-ink-2">Độ chính xác</span>
            <span className="text-lg font-black tabular-nums text-ok-text">{result.scorePercentage}%</span>
          </div>
          <div className="rounded-2xl border border-line bg-surface/95 p-3.5 text-left shadow-2xs">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-bg text-sky-fg">
              <Clock3 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="mt-2 block text-[11px] font-bold text-ink-2">Thời gian</span>
            <span className="text-sm font-extrabold tabular-nums text-ink">
              {minutes > 0 ? `${minutes} phút ` : ''}{seconds} giây
            </span>
          </div>
          <div className="rounded-2xl border border-line bg-surface/95 p-3.5 text-left shadow-2xs">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-no-bg text-no-text">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="mt-2 block text-[11px] font-bold text-ink-2">Streak tốt nhất</span>
            <span className="text-lg font-black tabular-nums text-no-text">{result.bestStreak}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={onRetryIncorrect}
          disabled={!hasIncorrect || !retryAvailable}
          aria-describedby={showRetryReason ? retryReasonId : undefined}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface py-3 text-xs font-extrabold text-ink transition hover:border-accent/40 hover:bg-canvas-2 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Ôn lại câu sai
        </button>
        <button
          type="button"
          onClick={onNewSession}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-accent py-3 text-xs font-extrabold text-on-accent shadow-[0_8px_20px_rgba(236,72,153,0.28)] transition hover:opacity-95 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          Bắt đầu phiên mới
        </button>
        <button
          type="button"
          onClick={onHome}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-tint py-3 text-xs font-extrabold text-accent-text transition hover:bg-tint-2 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Home className="h-3.5 w-3.5" aria-hidden="true" />
          Về trang tổng quan
        </button>
      </div>
      {showRetryReason && <p id={retryReasonId} className="text-xs font-semibold text-ink-2">{retryUnavailableReason}</p>}

      {hasIncorrect && (
        <div className="rounded-3xl border border-rose-fg/30 bg-rose-bg/50 p-5">
          <h3 className="flex items-center gap-2 text-sm font-black text-rose-fg">
            <XCircle className="h-4 w-4" aria-hidden="true" /> Câu cần xem lại
          </h3>
          <div className="mt-3 space-y-2">
            {result.answers
              .filter((answer) => !answer.isCorrect)
              .map((answer) => (
                <div key={`wrong-${answer.vocabularyId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface/90 px-3.5 py-2.5 text-xs">
                  <span className="font-extrabold text-ink">{answer.word}</span>
                  <span className="font-bold text-ok-text">{answer.correctAnswers.join(', ')}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-black text-ink">
          <CheckCircle2 className="h-4 w-4 text-accent-text" aria-hidden="true" /> Danh sách từ đã ôn
        </h2>
        <div className="divide-y divide-line">
          {result.answers.map((answer) => (
            <div key={answer.vocabularyId} className="flex items-center justify-between gap-3 py-3 text-xs">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-ink">{answer.word}</span>
                  <span className="text-ink-3" aria-hidden="true">→</span>
                  <span className="font-bold text-accent-text">{answer.correctAnswers.join(', ')}</span>
                </div>
                {answer.userAnswers.length > 0 && (
                  <p className="mt-1 truncate text-ink-2">Bạn trả lời: {answer.userAnswers.join(', ')}</p>
                )}
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${answer.isCorrect ? 'bg-ok-bg text-ok-text' : 'bg-rose-bg text-rose-fg'}`}>
                {answer.isCorrect ? 'Đã thuộc' : 'Cần ôn'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
