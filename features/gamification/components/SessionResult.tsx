'use client';

import React, { useId } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { AnimatedNumber } from './AnimatedNumber';
import type {
  GamificationErrorCode,
  SessionResult as SessionResultData,
} from '../types';

export interface SessionResultProps {
  /** Authoritative DTO from `get_learning_progress(view='session')`. */
  result: SessionResultData;
  /** Retry callback for unsaved, retryable errors (`lessonSaved === false && retryable`). */
  onRetrySave?: () => void;
  /** Disables the retry button and shows busy state while a retry is in flight. */
  isRetrying?: boolean;
  /** Optional section heading; defaults to a neutral gamification label. */
  title?: string;
  /** Optional wrapper classes for domain layout integration. */
  className?: string;
  /** Display scope for XP delta label; defaults to 'session' to preserve existing consumers. */
  scope?: 'session' | 'activity';
}

function getUnsavedErrorMessage(errorCode: GamificationErrorCode, retryable: boolean): string {
  switch (errorCode) {
    case 'RETRYABLE_BUSY':
      return 'Hệ thống đang bận nên chưa thể lưu phiên học. Bạn có thể thử lưu lại ngay bây giờ.';
    case 'NETWORK_UNKNOWN':
      return 'Kết nối bị gián đoạn nên chưa xác nhận được việc lưu bài học. Hãy thử lưu lại để đối chiếu an toàn.';
    case 'AUTH_REQUIRED':
    case 'FORBIDDEN':
      return 'Phiên đăng nhập không còn hợp lệ hoặc không đủ quyền. Vui lòng đăng nhập lại trước khi tiếp tục.';
    case 'KEY_CONFLICT':
    case 'VERSION_CONFLICT':
      return 'Dữ liệu phiên học đã thay đổi ở nơi khác. Vui lòng tải lại trạng thái mới nhất.';
    case 'SOURCE_CLOSED':
      return 'Phiên học này đã đóng nên không thể lưu thêm thay đổi.';
    default:
      return retryable
        ? 'Chưa thể lưu bài học lúc này. Bạn có thể thử lưu lại.'
        : 'Chưa thể lưu bài học lúc này. Vui lòng kiểm tra lại và thử sau.';
  }
}

function formatAsOfTime(asOf: string): string | null {
  const parsed = new Date(asOf);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(parsed);
  } catch {
    return null;
  }
}

export function SessionResult({
  result,
  onRetrySave,
  isRetrying = false,
  title = 'Kết quả thành tích',
  className = '',
  scope = 'session',
}: SessionResultProps) {
  const headingId = useId();
  const descriptionId = useId();
  const formattedAsOf = formatAsOfTime(result.asOf);
  const reduced = usePrefersReducedMotion();
  // A freshly finished session celebrates once on mount; a stored receipt never replays it.
  const celebrate = scope === 'session' && !reduced;

  if (result.status === 'confirmed') {
    const { xpDelta, totalXp, leveledUp, levelProgress } = result.xp;
    const { level, xpIntoLevel, xpToNextLevel } = levelProgress;
    const levelSpan = xpIntoLevel + xpToNextLevel;
    const progressPercent =
      levelSpan > 0
        ? Math.min(100, Math.max(0, Math.round((xpIntoLevel / levelSpan) * 100)))
        : 0;
    const nextLevel = level + 1;

    return (
      <section
        aria-labelledby={headingId}
        data-session-result-status="confirmed"
        data-lesson-saved="true"
        className={`rounded-2xl border border-line bg-surface text-left ${className}`.trim()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
          <h3 id={headingId} className="text-base font-bold tracking-tight text-ink">
            {title}
          </h3>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-bg px-3 py-1 text-xs font-semibold text-ok-text">
            <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5 shrink-0 text-ok-text" />
            <span>Đã lưu bài học · Đã xác nhận</span>
          </span>
        </div>

        {leveledUp && (
          <div
            role="status"
            aria-live="polite"
            className={`mx-5 mt-4 flex items-center gap-3 rounded-xl bg-accent px-4 py-3 text-on-accent ${celebrate ? 'gm-pop' : ''}`}
          >
            <Sparkles aria-hidden="true" className="w-5 h-5 shrink-0" />
            <p className="text-sm font-bold leading-snug">
              Chúc mừng! Bạn đã đạt Lv.{level}.
            </p>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-line border-t border-line">
          <div className="p-5 flex flex-col justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink-2">
              <TrendingUp aria-hidden="true" className="w-4 h-4 text-accent-text" />
              <span>{scope === 'activity' ? 'XP hoạt động' : 'XP phiên này'}</span>
            </span>

            <div className="space-y-1">
              <p className="text-4xl leading-none font-black tracking-tight text-ink tabular-nums">
                <span className="sr-only">+{xpDelta} XP</span>
                <span aria-hidden="true">
                  +<AnimatedNumber value={xpDelta} from={celebrate ? 0 : undefined} durationMs={800} /> XP
                </span>
              </p>
              <p className="text-xs text-ink-2 tabular-nums">
                Tổng tích lũy:{' '}
                <span className="font-bold text-ink">{totalXp} XP</span>
              </p>
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink-2">
                Cấp độ hiện tại
              </span>
              <span className="inline-flex items-center rounded-lg bg-tint px-2.5 py-0.5 text-base font-black tracking-tight text-accent-text tabular-nums">
                Lv.{level}
              </span>
            </div>

            <div className="space-y-2">
              <div
                role="progressbar"
                aria-label="Tiến độ cấp độ"
                aria-valuenow={xpIntoLevel}
                aria-valuemin={0}
                aria-valuemax={levelSpan}
                aria-valuetext={`${xpIntoLevel}/${levelSpan} XP, còn thiếu ${xpToNextLevel} XP để lên Lv.${nextLevel}`}
                className="h-3 w-full overflow-hidden rounded-full bg-tint-2"
              >
                <div
                  className={`h-full rounded-full bg-accent ${celebrate ? 'gm-fill' : ''}`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs text-ink-2 tabular-nums">
                <span className="font-bold text-ink">
                  {xpIntoLevel}/{levelSpan} XP
                </span>
                <span>
                  Còn thiếu{' '}
                  <strong className="font-bold text-ink">
                    {xpToNextLevel} XP
                  </strong>{' '}
                  lên Lv.{nextLevel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {formattedAsOf && (
          <p className="border-t border-line px-5 py-3 text-xs text-ink-2 tabular-nums">
            Xác nhận lúc {formattedAsOf}
          </p>
        )}
      </section>
    );
  }

  if (result.status === 'pending') {
    return (
      <section
        aria-labelledby={headingId}
        data-session-result-status="pending"
        data-lesson-saved="true"
        className={`relative overflow-hidden rounded-2xl border border-no-text/90 bg-no-bg p-4 sm:p-5 text-left ${className}`.trim()}
      >

        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3"
        >
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-no-bg/90 border border-no-text/80 text-no-text">
            <Clock aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id={headingId}
                className="text-sm font-bold tracking-tight text-ink"
              >
                Đã lưu bài học · Đang cập nhật thành tích
              </h3>
              <span
                aria-hidden="true"
                className="inline-flex h-2 w-2 rounded-full bg-no-dot motion-safe:animate-pulse"
              />
            </div>
            <p className="text-xs sm:text-sm text-ink-2 leading-relaxed">
              Kết quả học của bạn đã được lưu an toàn. Hệ thống đang đối chiếu điểm kinh nghiệm và cấp độ — bạn có thể tiếp tục học mà không cần làm lại bài này.
            </p>
            {formattedAsOf && (
              <p className="text-xs text-ink-2 tabular-nums pt-0.5">
                Ghi nhận lúc {formattedAsOf}
              </p>
            )}
          </div>
        </div>
      </section>
    );
  }

  // Error state: separate post-commit processing error (lessonSaved === true)
  // from an unsaved source mutation failure (lessonSaved === false).
  if (result.lessonSaved) {
    return (
      <section
        aria-labelledby={headingId}
        data-session-result-status="error"
        data-lesson-saved="true"
        className={`relative overflow-hidden rounded-2xl border border-no-text/90 bg-no-bg p-4 sm:p-5 text-left ${className}`.trim()}
      >

        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3"
        >
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-no-bg/90 border border-no-text/80 text-no-text">
            <ShieldCheck aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3
              id={headingId}
              className="text-sm font-bold tracking-tight text-ink"
            >
              Đã lưu bài học · Chưa cập nhật được thành tích
            </h3>
            <p className="text-xs sm:text-sm text-ink-2 leading-relaxed">
              Bài học của bạn đã được lưu an toàn. Hệ thống gặp sự cố khi tính thành tích và sẽ tự động xử lý lại — bạn không cần làm lại bài học này.
            </p>
            {result.reference && (
              <p className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs text-ink-2">
                <span>Mã tham chiếu:</span>
                <span className="inline-block rounded-lg border border-no-text/90 bg-surface/90 px-2 py-0.5 font-mono text-[11px] text-ink break-all">
                  {result.reference}
                </span>
              </p>
            )}
          </div>
        </div>
      </section>
    );
  }

  const canRetrySave = result.retryable && typeof onRetrySave === 'function';
  const errorMessage = getUnsavedErrorMessage(result.errorCode, result.retryable);

  return (
    <section
      aria-labelledby={headingId}
      data-session-result-status="error"
      data-lesson-saved="false"
      className={`relative overflow-hidden rounded-2xl border border-rose-fg/90 bg-canvas-2 p-4 sm:p-5 text-left space-y-3.5 ${className}`.trim()}
    >

      <div
        role="alert"
        aria-live="assertive"
        className="flex items-start gap-3"
      >
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-bg/90 border border-rose-fg/80 text-rose-fg">
          <AlertTriangle aria-hidden="true" className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h3
            id={headingId}
            className="text-sm font-bold tracking-tight text-rose-fg"
          >
            Chưa lưu được bài học
          </h3>
          <p
            id={descriptionId}
            className="text-xs sm:text-sm text-rose-fg leading-relaxed"
          >
            {errorMessage}
          </p>
        </div>
      </div>

      {canRetrySave && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-0.5 sm:pl-12">
          <button
            type="button"
            onClick={onRetrySave}
            disabled={isRetrying}
            aria-busy={isRetrying || undefined}
            aria-describedby={descriptionId}
            className="toeic-pressable w-full sm:w-auto min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-xs sm:text-sm font-bold text-on-accent shadow-xs hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF5F7] cursor-pointer"
          >
            <RefreshCw
              aria-hidden="true"
              className={`w-4 h-4 shrink-0 ${isRetrying ? 'motion-safe:animate-spin' : ''}`}
            />
            <span>{isRetrying ? 'Đang lưu lại...' : 'Thử lưu lại'}</span>
          </button>
        </div>
      )}
    </section>
  );
}

export default SessionResult;
