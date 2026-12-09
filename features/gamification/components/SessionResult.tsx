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
        className={`rounded-2xl border border-[#F3C6DB] bg-white text-left ${className}`.trim()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
          <h3 id={headingId} className="text-base font-bold tracking-tight text-gray-900">
            {title}
          </h3>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
            <span>Đã lưu bài học · Đã xác nhận</span>
          </span>
        </div>

        {leveledUp && (
          <div
            role="status"
            aria-live="polite"
            className={`mx-5 mt-4 flex items-center gap-3 rounded-xl bg-[#DB2777] px-4 py-3 text-white ${celebrate ? 'gm-pop' : ''}`}
          >
            <Sparkles aria-hidden="true" className="w-5 h-5 shrink-0" />
            <p className="text-sm font-bold leading-snug">
              Chúc mừng! Bạn đã đạt Lv.{level}.
            </p>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#F8D7E6] border-t border-[#F8D7E6]">
          <div className="p-5 flex flex-col justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600">
              <TrendingUp aria-hidden="true" className="w-4 h-4 text-[#BE185D]" />
              <span>{scope === 'activity' ? 'XP hoạt động' : 'XP phiên này'}</span>
            </span>

            <div className="space-y-1">
              <p className="text-4xl leading-none font-black tracking-tight text-gray-900 tabular-nums">
                <span className="sr-only">+{xpDelta} XP</span>
                <span aria-hidden="true">
                  +<AnimatedNumber value={xpDelta} from={celebrate ? 0 : undefined} durationMs={800} /> XP
                </span>
              </p>
              <p className="text-xs text-gray-600 tabular-nums">
                Tổng tích lũy:{' '}
                <span className="font-bold text-gray-900">{totalXp} XP</span>
              </p>
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-gray-600">
                Cấp độ hiện tại
              </span>
              <span className="inline-flex items-center rounded-lg bg-[#FFF1F2] px-2.5 py-0.5 text-base font-black tracking-tight text-[#BE185D] tabular-nums">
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
                className="h-3 w-full overflow-hidden rounded-full bg-[#F8D7E6]"
              >
                <div
                  className={`h-full rounded-full bg-[#DB2777] ${celebrate ? 'gm-fill' : ''}`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs text-gray-600 tabular-nums">
                <span className="font-bold text-gray-900">
                  {xpIntoLevel}/{levelSpan} XP
                </span>
                <span>
                  Còn thiếu{' '}
                  <strong className="font-bold text-gray-900">
                    {xpToNextLevel} XP
                  </strong>{' '}
                  lên Lv.{nextLevel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {formattedAsOf && (
          <p className="border-t border-[#F8D7E6] px-5 py-3 text-xs text-gray-600 tabular-nums">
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
        className={`relative overflow-hidden rounded-2xl border border-amber-200/90 bg-[#FFFBF2] p-4 sm:p-5 text-left ${className}`.trim()}
      >

        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3"
        >
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/90 border border-amber-200/80 text-amber-800">
            <Clock aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id={headingId}
                className="text-sm font-bold tracking-tight text-gray-900"
              >
                Đã lưu bài học · Đang cập nhật thành tích
              </h3>
              <span
                aria-hidden="true"
                className="inline-flex h-2 w-2 rounded-full bg-amber-500 motion-safe:animate-pulse"
              />
            </div>
            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
              Kết quả học của bạn đã được lưu an toàn. Hệ thống đang đối chiếu điểm kinh nghiệm và cấp độ — bạn có thể tiếp tục học mà không cần làm lại bài này.
            </p>
            {formattedAsOf && (
              <p className="text-xs text-gray-600 tabular-nums pt-0.5">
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
        className={`relative overflow-hidden rounded-2xl border border-amber-200/90 bg-[#FFFBF2] p-4 sm:p-5 text-left ${className}`.trim()}
      >

        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3"
        >
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/90 border border-amber-200/80 text-amber-800">
            <ShieldCheck aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3
              id={headingId}
              className="text-sm font-bold tracking-tight text-gray-900"
            >
              Đã lưu bài học · Chưa cập nhật được thành tích
            </h3>
            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
              Bài học của bạn đã được lưu an toàn. Hệ thống gặp sự cố khi tính thành tích và sẽ tự động xử lý lại — bạn không cần làm lại bài học này.
            </p>
            {result.reference && (
              <p className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs text-gray-700">
                <span>Mã tham chiếu:</span>
                <span className="inline-block rounded-lg border border-amber-200/90 bg-white/90 px-2 py-0.5 font-mono text-[11px] text-gray-800 break-all">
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
      className={`relative overflow-hidden rounded-2xl border border-rose-200/90 bg-[#FFF5F7] p-4 sm:p-5 text-left space-y-3.5 ${className}`.trim()}
    >

      <div
        role="alert"
        aria-live="assertive"
        className="flex items-start gap-3"
      >
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100/90 border border-rose-200/80 text-rose-700">
          <AlertTriangle aria-hidden="true" className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h3
            id={headingId}
            className="text-sm font-bold tracking-tight text-rose-950"
          >
            Chưa lưu được bài học
          </h3>
          <p
            id={descriptionId}
            className="text-xs sm:text-sm text-rose-900 leading-relaxed"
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
            className="toeic-pressable w-full sm:w-auto min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#BE185D] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF5F7] cursor-pointer"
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
