'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LoaderCircle, Play, RotateCcw, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ToeicTestPart } from '../types';
import type { ToeicAttemptSession } from '../attemptContracts';
import { ToeicHistoryError } from '../historyContracts';
import { getToeicTestProgress, startToeicWrongQuestionAttempt } from '../services/toeicHistoryService';
import { abandonToeicAttempt, getToeicAttemptSession } from '../services/toeicAttemptService';
import { getToeicAttemptReview } from '../services/toeicSubmissionService';

type ActiveLookupResult = {
  session: ToeicAttemptSession;
  isSameWrongRetry: boolean;
  testId: string;
};

/**
 * Resolves the active `in_progress` session via sanctioned SECURITY DEFINER RPCs:
 * `get_toeic_attempt_review` -> `get_toeic_test_progress` (returns `latestAttemptId`
 * for ANY selected_parts subset) -> `get_toeic_attempt_session`.
 */
async function findActivePracticeSession(
  sourceAttemptId: string,
  knownTestId?: string,
): Promise<ActiveLookupResult | null> {
  const review = await getToeicAttemptReview(sourceAttemptId).catch(() => null);
  const testId = knownTestId ?? review?.testId;
  if (!testId) return null;

  const [progress] = await getToeicTestProgress([testId]).catch(() => []);
  if (!progress?.hasActiveAttempt || !progress.latestAttemptId) return null;

  const session = await getToeicAttemptSession(progress.latestAttemptId).catch(() => null);
  if (!session || session.status !== 'in_progress') return null;

  const wrongItems = review
    ? review.items.filter((item) => item.selectedAnswer !== null && item.isCorrect !== true)
    : [];
  const wrongParts = [...new Set(wrongItems.map((item) => item.part))].sort(
    (a, b) => a - b,
  ) as ToeicTestPart[];
  const sessionParts = [...session.selectedParts].sort((a, b) => a - b);

  const isSameWrongRetry =
    session.mode === 'practice' &&
    wrongItems.length > 0 &&
    session.totalQuestions === wrongItems.length &&
    sessionParts.join(',') === wrongParts.join(',');

  return { session, isSameWrongRetry, testId };
}

export function ToeicWrongQuestionRetryButton({
  sourceAttemptId,
  testId,
  label = 'Làm lại câu sai',
  className,
}: {
  sourceAttemptId: string;
  testId?: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictAttemptId, setConflictAttemptId] = useState<string | null>(null);
  const [fallbackTestId, setFallbackTestId] = useState<string | null>(testId ?? null);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);

  useEffect(() => {
    if (!confirming) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        setConfirming(false);
        setConflictAttemptId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, confirming]);

  const start = async () => {
    setBusy(true);
    setError(null);
    setConflictAttemptId(null);
    try {
      if (!idempotencyKey) return;
      const session = await startToeicWrongQuestionAttempt({ sourceAttemptId, idempotencyKey });
      setConfirming(false);
      setIdempotencyKey(null);
      router.push(`/app/tests/attempts/${session.attemptId}`);
    } catch (cause) {
      if (cause instanceof ToeicHistoryError && cause.code === 'NO_WRONG_QUESTIONS') {
        setError('Không có câu sai để luyện lại.');
        setIdempotencyKey(null);
      } else if (cause instanceof ToeicHistoryError && cause.code === 'DUPLICATE_ACTIVE_ATTEMPT') {
        const active = await findActivePracticeSession(sourceAttemptId, testId).catch(() => null);
        if (active?.isSameWrongRetry) {
          // Same wrong-question retry session was left open -> auto-resume seamlessly!
          setConfirming(false);
          setIdempotencyKey(null);
          router.push(`/app/tests/attempts/${active.session.attemptId}`);
          return;
        }
        if (active) {
          setFallbackTestId(active.testId);
          setConflictAttemptId(active.session.attemptId);
          return;
        }
        setError('Đề này đang có một phiên luyện tập chưa hoàn thành. Hãy vào trang đề để tiếp tục hoặc hủy phiên đó.');
      } else {
        setError('Không thể tạo phiên luyện câu sai lúc này. Hãy bấm xác nhận để thử lại.');
      }
    } finally {
      setBusy(false);
    }
  };

  const replaceAndStart = async () => {
    if (!conflictAttemptId) return;
    setBusy(true);
    setError(null);
    try {
      await abandonToeicAttempt(conflictAttemptId);
      const session = await startToeicWrongQuestionAttempt({
        sourceAttemptId,
        idempotencyKey: crypto.randomUUID(),
      });
      setConfirming(false);
      setConflictAttemptId(null);
      setIdempotencyKey(null);
      router.push(`/app/tests/attempts/${session.attemptId}`);
    } catch {
      setError('Không thể hủy phiên cũ và tạo phiên mới lúc này. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const modal = confirming ? (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onMouseDown={() => {
        if (!busy) {
          setConfirming(false);
          setConflictAttemptId(null);
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="toeic-retry-wrong-title"
        className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-bg text-rose-fg">
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id="toeic-retry-wrong-title" className="text-base font-extrabold text-ink">
              {conflictAttemptId ? 'Đề đang có phiên luyện dở' : 'Làm lại các câu trả lời sai?'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              setConflictAttemptId(null);
            }}
            disabled={busy}
            aria-label="Đóng"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 hover:bg-tint hover:text-accent-text disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {conflictAttemptId ? (
          <>
            <p className="mt-3 text-sm leading-6 text-ink-2">
              Đề này đang có một phiên luyện tập khác chưa hoàn thành. Bạn muốn quay lại làm tiếp phiên cũ hay hủy phiên cũ để làm lại các câu sai ngay?
            </p>
            {error && (
              <p className="mt-3 rounded-xl border border-rose-fg/30 bg-rose-bg px-3 py-2 text-xs font-semibold text-rose-fg" role="alert">
                {error}
              </p>
            )}
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirming(false);
                  setConflictAttemptId(null);
                  router.push(`/app/tests/attempts/${conflictAttemptId}`);
                }}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-tint px-4 text-sm font-bold text-accent-text hover:bg-tint-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Tiếp tục phiên đang làm
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void replaceAndStart()}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-rose-fg px-4 text-sm font-bold text-on-accent shadow-sm hover:bg-rose-fg/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-fg disabled:opacity-60"
              >
                {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {busy ? 'Đang tạo phiên…' : 'Hủy phiên cũ & Tạo phiên mới'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-ink-2">
              Hệ thống sẽ tạo một phiên luyện tập mới chỉ gồm các câu bạn đã làm sai. Lịch sử và kết quả bài làm cũ vẫn được giữ nguyên.
            </p>

            {error && (
              <p className="mt-3 rounded-xl border border-rose-fg/30 bg-rose-bg px-3 py-2 text-xs font-semibold text-rose-fg" role="alert">
                {error}
              </p>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-bold text-ink-2 hover:bg-canvas-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
              >
                Hủy
              </button>
              {error && fallbackTestId && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(false);
                    router.push(`/app/tests/${fallbackTestId}`);
                  }}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-line bg-tint px-4 text-sm font-bold text-accent-text hover:bg-tint-2"
                >
                  Mở trang đề
                </button>
              )}
              <button
                type="button"
                onClick={() => void start()}
                disabled={busy}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-on-accent shadow-sm hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
              >
                {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {busy ? 'Đang tạo phiên…' : 'Bắt đầu làm lại'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setConflictAttemptId(null);
          setIdempotencyKey(crypto.randomUUID());
          setConfirming(true);
        }}
        className={
          className ??
          'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-bold text-accent-text transition hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
        }
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>{label}</span>
      </button>
      {modal && typeof document !== 'undefined' && createPortal(modal, document.body)}
    </>
  );
}
