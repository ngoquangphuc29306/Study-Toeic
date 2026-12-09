'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  HelpCircle,
  Pause,
  Play,
  RefreshCw,
  Shield,
  Snowflake,
  Target,
  TrendingUp,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type {
  LearningDayState,
  LearningGoal,
  PersonalProgressData,
  ProgressPeriod,
} from '../types';

export interface PersonalProgressProps {
  data: PersonalProgressData | null;
  loading: boolean;
  error: string | null;
  onPeriodChange: (period: ProgressPeriod) => void;
  onPause: (paused: boolean, expectedVersion: number) => Promise<void>;
  onContinueLearning: () => void;
  onRetry: () => void;
}

const PERIOD_OPTIONS: readonly { value: ProgressPeriod; label: string }[] = [
  { value: 'day', label: 'Hôm nay' },
  { value: 'week', label: 'Tuần này' },
  { value: 'month', label: 'Tháng này' },
  { value: 'all', label: 'Tất cả' },
];

type HeatmapVisualState = LearningDayState | 'protected_incident' | 'unknown';

const HEATMAP_STATE_META: Record<
  HeatmapVisualState,
  { label: string; shortMark: string; cellClass: string; legendClass: string }
> = {
  learned: {
    label: 'Đã học',
    shortMark: '✓',
    cellClass: 'bg-emerald-100 border-emerald-300 text-emerald-900',
    legendClass: 'bg-emerald-100 border-emerald-300 text-emerald-900',
  },
  qualified: {
    label: 'Đạt hôm nay',
    shortMark: '✓',
    cellClass: 'bg-emerald-100 border-emerald-400 text-emerald-900 ring-1 ring-emerald-300',
    legendClass: 'bg-emerald-100 border-emerald-400 text-emerald-900',
  },
  protected: {
    label: 'Bảo vệ (Freeze)',
    shortMark: '❄',
    cellClass: 'bg-sky-100 border-sky-300 text-sky-900',
    legendClass: 'bg-sky-100 border-sky-300 text-sky-900',
  },
  protected_incident: {
    label: 'Bảo vệ sự cố',
    shortMark: '🛡',
    cellClass: 'bg-indigo-50 border-indigo-300 text-indigo-900',
    legendClass: 'bg-indigo-50 border-indigo-300 text-indigo-900',
  },
  pending: {
    label: 'Đang xác nhận',
    shortMark: '…',
    cellClass: 'bg-amber-50 border-amber-300 border-dashed text-amber-900',
    legendClass: 'bg-amber-50 border-amber-300 border-dashed text-amber-900',
  },
  open: {
    label: 'Đang học',
    shortMark: '•',
    cellClass: 'bg-[#FFF1F2] border-[#F9A8D4] text-[#9D174D]',
    legendClass: 'bg-[#FFF1F2] border-[#F9A8D4] text-[#9D174D]',
  },
  missed: {
    label: 'Chưa đạt',
    shortMark: '–',
    cellClass: 'bg-white border-gray-200 text-gray-500',
    legendClass: 'bg-white border-gray-200 text-gray-500',
  },
  unknown: {
    label: 'Chưa rõ dữ liệu',
    shortMark: '?',
    cellClass: 'bg-slate-100 border-slate-300 border-dotted text-slate-700',
    legendClass: 'bg-slate-100 border-slate-300 border-dotted text-slate-700',
  },
};

const FEATURE_LABELS: Record<string, string> = {
  flashcards: 'Flashcard & Từ vựng',
  synonyms: 'Luyện từ đồng nghĩa',
  games: 'Trò chơi luyện tập',
  toeic_practice: 'Luyện đề TOEIC',
  toeic_exam: 'Thi thử TOEIC',
  unknown: 'Chưa phân loại',
};

const FOCUS_LABELS: Record<string, string> = {
  vocabulary: 'Từ vựng',
  listening: 'Nghe hiểu',
  reading: 'Đọc hiểu',
  grammar: 'Ngữ pháp',
  pronunciation: 'Phát âm',
  unknown: 'Chưa rõ trọng tâm',
};

function formatDurationMs(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000);
  if (totalMinutes < 60) {
    return `${totalMinutes} phút`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  return remMinutes > 0 ? `${hours} giờ ${remMinutes} phút` : `${hours} giờ`;
}

function formatComparisonDelta(
  delta: number | null,
  unit: 'xp' | 'ms' | 'days',
): string {
  if (delta === null) {
    return 'Chưa có kỳ tương đương để so sánh';
  }
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
  const absVal = Math.abs(delta);
  if (unit === 'xp') {
    return `${sign}${absVal} XP so với cùng phần kỳ trước`;
  }
  if (unit === 'days') {
    return `${sign}${absVal} ngày so với cùng phần kỳ trước`;
  }
  return `${sign}${formatDurationMs(absVal)} so với cùng phần kỳ trước`;
}

function formatShortDate(isoDay: string): string {
  const parts = isoDay.split('-');
  if (parts.length !== 3) return isoDay;
  return `${parts[2]}/${parts[1]}`;
}

function formatAsOf(asOf: string): string | null {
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

function getInclusiveDaySpan(startsOn: string, endsOn: string): number | null {
  const start = Date.parse(`${startsOn}T00:00:00Z`);
  const end = Date.parse(`${endsOn}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  const days = Math.floor((end - start) / 86_400_000) + 1;
  return days >= 1 ? days : null;
}

function formatGoalMetricUnit(metric: LearningGoal['metric']): string {
  switch (metric) {
    case 'active_minutes':
      return 'phút';
    case 'new_words':
      return 'từ mới';
    case 'learning_days':
      return 'ngày học';
  }
}

function GoalSummaryItem({
  heading,
  goal,
  newWordsSupported,
}: {
  heading: string;
  goal: LearningGoal | null;
  newWordsSupported: boolean;
}) {
  if (!goal || goal.status === 'cancelled') {
    return (
      <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFFDFD] p-3.5 space-y-1">
        <p className="text-xs font-semibold text-gray-600">{heading}</p>
        <p className="text-sm font-semibold text-gray-800">Chưa đặt mục tiêu</p>
        <p className="text-xs text-gray-600">
          Mục tiêu hoàn toàn tự nguyện — bạn có thể thiết lập bất cứ lúc nào ở phần Cài đặt mục tiêu.
        </p>
      </div>
    );
  }

  const unit = formatGoalMetricUnit(goal.metric);
  const isUnsupportedNewWords = goal.metric === 'new_words' && !newWordsSupported;
  const goalRatio =
    goal.progress !== null && goal.target > 0
      ? Math.min(1, Math.max(0, goal.progress / goal.target))
      : 0;

  return (
    <div className="rounded-2xl border border-[#FCE7F3] bg-white p-3.5 space-y-2 shadow-[0_2px_10px_-4px_rgba(244,114,182,0.10)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-200 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 hover:border-[#F9A8D4] motion-reduce:transition-none motion-reduce:transform-none">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-gray-600">{heading}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {goal.status === 'orientation' && (
            <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
              Tuần làm quen
            </span>
          )}
          {goal.pending && (
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              Đang xác nhận
            </span>
          )}
          {!goal.pending && goal.completed === true && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
              <CheckCircle2 aria-hidden="true" className="w-3 h-3" />
              Đã hoàn thành
            </span>
          )}
        </div>
      </div>

      <p className="text-sm font-bold text-gray-900 tabular-nums">
        Mục tiêu: {goal.target} {unit}
        {goal.focus ? ` · Trọng tâm: ${goal.focus}` : ''}
      </p>

      {isUnsupportedNewWords ? (
        <p className="text-xs text-slate-700">
          Chưa hỗ trợ xác minh từ mới do thiếu lịch sử học đầy đủ.
        </p>
      ) : goal.progress !== null ? (
        <div className="space-y-1.5">
          <div
            role="progressbar"
            aria-label={`${heading}: ${goal.progress}/${goal.target} ${unit}`}
            aria-valuenow={Math.min(goal.progress, goal.target)}
            aria-valuemin={0}
            aria-valuemax={goal.target}
            className="h-2 w-full overflow-hidden rounded-full bg-[#FCE7F3]"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#DB2777] to-[#F472B6] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-reduce:transition-none"
              style={{
                transform: `scaleX(${goalRatio})`,
              }}
            />
          </div>
          <p className="text-xs text-gray-600 tabular-nums">
            Tiến độ đã xác nhận:{' '}
            <strong className="text-gray-900">
              {goal.progress}/{goal.target} {unit}
            </strong>
          </p>
        </div>
      ) : (
        <p className="text-xs text-gray-600">
          Áp dụng từ {formatShortDate(goal.startsOn)}
          {goal.repeatWeekly ? ' · Tự động lặp hàng tuần' : ''}
        </p>
      )}
    </div>
  );
}

function AxisBreakdownCard({
  title,
  subtitle,
  items,
  labelMap,
  barColorClass,
}: {
  title: string;
  subtitle: string;
  items: { key: string; activeMs: number }[];
  labelMap: Record<string, string>;
  barColorClass: string;
}) {
  const axisTotalMs = items.reduce((sum, item) => sum + Math.max(0, item.activeMs), 0);

  return (
    <div className="rounded-2xl border border-[#FCE7F3] bg-white p-4 space-y-3 shadow-[0_2px_12px_-4px_rgba(244,114,182,0.10)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-200 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 hover:border-[#F9A8D4] motion-reduce:transition-none motion-reduce:transform-none">
      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-gray-900">{title}</h3>
          <span className="text-xs font-semibold text-gray-600 tabular-nums">
            Tổng trục: {formatDurationMs(axisTotalMs)}
          </span>
        </div>
        <p className="text-xs text-gray-600">{subtitle}</p>
      </div>

      {items.length === 0 || axisTotalMs === 0 ? (
        <p className="text-xs text-gray-600 py-2">
          Chưa có thời gian học chủ động nào được xác nhận trong kỳ này.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const pct =
              axisTotalMs > 0
                ? Math.round((Math.max(0, item.activeMs) / axisTotalMs) * 100)
                : 0;
            const label = labelMap[item.key] ?? item.key;
            return (
              <li key={item.key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-semibold text-gray-800">{label}</span>
                  <span className="text-gray-600 tabular-nums">
                    {formatDurationMs(item.activeMs)} ({pct}%)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${label}: ${formatDurationMs(item.activeMs)} (${pct}%)`}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 w-full overflow-hidden rounded-full bg-[#FFF1F2]"
                >
                  <div
                    className={`h-full w-full origin-left rounded-full motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-reduce:transition-none ${barColorClass}`}
                    style={{ transform: `scaleX(${pct / 100})` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function PersonalProgress({
  data,
  loading,
  error,
  onPeriodChange,
  onPause,
  onContinueLearning,
  onRetry,
}: PersonalProgressProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prevPeriodRef = useRef<ProgressPeriod | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const [pauseBusy, setPauseBusy] = useState(false);
  const [pauseError, setPauseError] = useState<string | null>(null);

  const hasData = data !== null;
  const activePeriod = data?.period ?? null;

  // Restrained one-time first-entry reveal when progress data is present
  useEffect(() => {
    if (!hasData || hasRevealedRef.current || !sectionRef.current) return;
    hasRevealedRef.current = true;

    const ctx = gsap.context(() => {
      const blocks = sectionRef.current?.querySelectorAll<HTMLElement>('[data-motion-reveal]');
      if (!blocks || blocks.length === 0) return;
      if (prefersReducedMotion) {
        gsap.set(blocks, { clearProps: 'opacity,transform' });
        return;
      }
      gsap.fromTo(
        blocks,
        { opacity: 0, y: motionTokens.distance.medium },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.normal,
          ease: motionTokens.ease.standard,
          stagger: 0.04,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [hasData, prefersReducedMotion]);

  // Subtle crossfade when switching stats period (no travel, no cell animation)
  useEffect(() => {
    if (!activePeriod || !sectionRef.current) return;
    if (prevPeriodRef.current === null) {
      prevPeriodRef.current = activePeriod;
      return;
    }
    if (prevPeriodRef.current === activePeriod) return;
    prevPeriodRef.current = activePeriod;

    const ctx = gsap.context(() => {
      const panels = sectionRef.current?.querySelectorAll<HTMLElement>('[data-motion-period-panel]');
      if (!panels || panels.length === 0) return;
      if (prefersReducedMotion) {
        gsap.set(panels, { clearProps: 'opacity' });
        return;
      }
      gsap.fromTo(
        panels,
        { opacity: 0.72 },
        {
          opacity: 1,
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
          clearProps: 'opacity',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [activePeriod, prefersReducedMotion]);

  // Short status transition when inline alerts appear
  useEffect(() => {
    if (!hasData || (!pauseError && !error) || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      const notices = sectionRef.current?.querySelectorAll<HTMLElement>('[data-motion-status]');
      if (!notices || notices.length === 0) return;
      if (prefersReducedMotion) {
        gsap.set(notices, { clearProps: 'opacity,transform' });
        return;
      }
      gsap.fromTo(
        notices,
        { opacity: 0, y: motionTokens.distance.small },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [error, hasData, pauseError, prefersReducedMotion]);

  const handleTogglePause = async () => {
    if (!data || pauseBusy) return;
    setPauseBusy(true);
    setPauseError(null);
    try {
      await onPause(!data.timePaused, data.timeControlVersion);
    } catch (err) {
      setPauseError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể cập nhật trạng thái tạm nghỉ lúc này. Vui lòng thử lại.',
      );
    } finally {
      setPauseBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <section
        aria-labelledby={headingId}
        aria-busy="true"
        role="status"
        className="rounded-[28px] border border-[#FCE7F3] bg-white p-5 sm:p-6 space-y-4 shadow-[0_6px_24px_-6px_rgba(244,114,182,0.10)]"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id={headingId} className="text-lg font-bold text-gray-900">
            Tiến bộ của bạn
          </h2>
          <span className="text-xs font-semibold text-[#BE185D]">
            Đang tải dữ liệu đã xác nhận...
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-hidden="true">
          <div className="h-24 rounded-2xl bg-[#FFF1F2]/70 motion-safe:animate-pulse" />
          <div className="h-24 rounded-2xl bg-[#FFF1F2]/70 motion-safe:animate-pulse" />
          <div className="h-24 rounded-2xl bg-[#FFF1F2]/70 motion-safe:animate-pulse" />
        </div>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section
        aria-labelledby={headingId}
        className="rounded-[28px] border border-rose-200 bg-gradient-to-b from-[#FFF5F7] to-white p-5 sm:p-6 space-y-4"
      >
        <div role="alert" className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
            <AlertTriangle aria-hidden="true" className="w-5 h-5" />
          </span>
          <div className="space-y-1">
            <h2 id={headingId} className="text-base font-bold text-rose-950">
              Chưa thể tải tiến bộ cá nhân
            </h2>
            <p className="text-sm text-rose-900 leading-relaxed">{error}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#BE185D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="w-4 h-4" />
            <span>Thử tải lại</span>
          </button>
          <button
            type="button"
            onClick={onContinueLearning}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-[#FBCFE8] bg-white px-5 py-2.5 text-sm font-bold text-[#9D174D] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <BookOpen aria-hidden="true" className="w-4 h-4" />
            <span>Tiếp tục học</span>
          </button>
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section
        aria-labelledby={headingId}
        className="rounded-[28px] border border-[#FCE7F3] bg-white p-5 sm:p-6 space-y-4"
      >
        <h2 id={headingId} className="text-lg font-bold text-gray-900">
          Tiến bộ của bạn
        </h2>
        <p className="text-sm text-gray-700 leading-relaxed">
          Chưa có dữ liệu tiến bộ để hiển thị. Bạn có thể bắt đầu phiên học ngay bây giờ hoặc tải lại trạng thái.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onContinueLearning}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#BE185D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <span>Tiếp tục học</span>
            <ArrowRight aria-hidden="true" className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-[#FBCFE8] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="w-4 h-4" />
            <span>Tải lại</span>
          </button>
        </div>
      </section>
    );
  }

  const { level, xpIntoLevel, xpToNextLevel, totalXp } = data.levelProgress;
  const levelSpan = xpIntoLevel + xpToNextLevel;
  const levelPct =
    levelSpan > 0
      ? Math.min(100, Math.max(0, Math.round((xpIntoLevel / levelSpan) * 100)))
      : 0;
  const daySpan = getInclusiveDaySpan(data.startsOn, data.endsOn);
  const avgActiveMsPerDay =
    daySpan !== null ? Math.round(data.activeMs / daySpan) : null;
  const avgXpPerDay =
    daySpan !== null ? Math.round(data.xp / daySpan) : null;
  const formattedAsOf = formatAsOf(data.asOf);
  const todayMinutes = Math.floor(Math.max(0, data.todayActiveMs) / 60_000);
  const todayHabitPct = Math.min(
    100,
    Math.round((Math.max(0, data.todayActiveMs) / 300_000) * 100),
  );

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="space-y-5 text-left"
    >
      {/* Hero: Learning First — Continue Learning + Today's Minimum Habit + Pause Control */}
      <div
        data-motion-reveal=""
        className="relative overflow-hidden rounded-[28px] border border-[#FBCFE8] bg-gradient-to-br from-[#FFF7FA] via-white to-[#FFF1F2]/70 p-5 sm:p-6 shadow-[0_8px_28px_-8px_rgba(237,79,142,0.14)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#F9A8D4] via-[#DB2777] to-[#F472B6]"
        />

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={headingId}
                className="text-xl sm:text-2xl font-black tracking-tight text-gray-900"
              >
                Tiến bộ học tập của bạn
              </h2>
              {loading && (
                <span
                  role="status"
                  aria-live="polite"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#BE185D]"
                >
                  <RefreshCw aria-hidden="true" className="w-3 h-3 motion-safe:animate-spin" />
                  Đang cập nhật...
                </span>
              )}
            </div>

            <p className="text-sm text-gray-700 leading-relaxed">
              Hôm nay bạn đã học chủ động{' '}
              <strong className="font-bold text-gray-900 tabular-nums">
                {formatDurationMs(data.todayActiveMs)}
              </strong>
              {data.todayQualified
                ? ' — đã chạm ngưỡng thói quen tối thiểu hôm nay.'
                : ' — còn cần thêm thời gian để chạm ngưỡng thói quen tối thiểu.'}
            </p>

            <div className="space-y-1.5 pt-1">
              <div
                role="progressbar"
                aria-label="Ngưỡng thói quen tối thiểu 5 phút hôm nay"
                aria-valuenow={Math.min(todayMinutes, 5)}
                aria-valuemin={0}
                aria-valuemax={5}
                aria-valuetext={`${todayMinutes}/5 phút cho ngưỡng thói quen tối thiểu hôm nay`}
                className="h-2 w-full max-w-md overflow-hidden rounded-full bg-[#FCE7F3]"
              >
                <div
                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#DB2777] to-[#F472B6] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-reduce:transition-none"
                  style={{ transform: `scaleX(${todayHabitPct / 100})` }}
                />
              </div>
              <p className="text-xs text-gray-600">
                Mốc 5 phút chỉ là ngưỡng thói quen tối thiểu cho một ngày học, không phải công thức tính XP.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onContinueLearning}
              className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#BE185D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
            >
              <BookOpen aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>Tiếp tục học</span>
              <ArrowRight aria-hidden="true" className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleTogglePause}
              disabled={pauseBusy}
              aria-busy={pauseBusy || undefined}
              aria-pressed={data.timePaused}
              className={`toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${
                data.timePaused
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-[#FBCFE8] bg-white text-gray-800 hover:bg-[#FFF1F2]'
              }`}
            >
              {data.timePaused ? (
                <>
                  <Play aria-hidden="true" className="w-4 h-4 shrink-0" />
                  <span>{pauseBusy ? 'Đang cập nhật...' : 'Tiếp tục tính giờ học'}</span>
                </>
              ) : (
                <>
                  <Pause aria-hidden="true" className="w-4 h-4 shrink-0" />
                  <span>{pauseBusy ? 'Đang cập nhật...' : 'Tạm nghỉ tính giờ'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {pauseError && (
          <div
            role="alert"
            data-motion-status=""
            className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-900"
          >
            {pauseError}
          </div>
        )}

        {error && (
          <div
            role="alert"
            data-motion-status=""
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-900"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[36px] rounded-xl border border-rose-300 bg-white px-3 py-1 text-xs font-bold text-rose-900 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        )}

        {data.pending && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900"
          >
            <Clock aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
            <p>
              Một số hoạt động gần đây đang chờ máy chủ đối soát. Số liệu xác nhận sẽ tự động cập nhật sau khi hoàn tất.
            </p>
          </div>
        )}
      </div>

      {/* Period Selector + Range Info */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div
          role="group"
          aria-label="Chọn kỳ thống kê"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#FCE7F3] bg-white p-1.5 shadow-2xs"
        >
          {PERIOD_OPTIONS.map((option) => {
            const selected = data.period === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onPeriodChange(option.value)}
                className={`toeic-pressable min-h-[44px] scroll-my-4 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-1 cursor-pointer ${
                  selected
                    ? 'bg-[#DB2777] text-white shadow-xs'
                    : 'text-gray-700 hover:bg-[#FFF1F2] hover:text-[#9D174D]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-gray-600 tabular-nums">
          Khoảng thời gian: <strong className="text-gray-800">{formatShortDate(data.startsOn)} – {formatShortDate(data.endsOn)}</strong>
          {formattedAsOf ? ` · Cập nhật ${formattedAsOf}` : ''}
        </p>
      </div>

      {/* Totals + Same-Elapsed-Period Comparisons + Daily Average */}
      <div
        data-motion-reveal=""
        data-motion-period-panel=""
        className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
      >
        <div className="rounded-2xl border border-[#FCE7F3] bg-white p-4 space-y-1.5 shadow-[0_2px_12px_-4px_rgba(244,114,182,0.10)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-200 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 hover:border-[#F9A8D4] motion-reduce:transition-none motion-reduce:transform-none">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-600">
            <TrendingUp aria-hidden="true" className="w-4 h-4 text-[#BE185D]" />
            <span>XP trong kỳ</span>
          </div>
          <p className="text-2xl font-black text-gray-900 tabular-nums">
            {data.xp} XP
          </p>
          <p className="text-xs text-gray-600 tabular-nums">
            {formatComparisonDelta(data.comparison.xp, 'xp')}
          </p>
          {avgXpPerDay !== null && (
            <p className="text-xs text-gray-500 tabular-nums">
              Trung bình: {avgXpPerDay} XP/ngày ({daySpan} ngày)
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#FCE7F3] bg-white p-4 space-y-1.5 shadow-[0_2px_12px_-4px_rgba(244,114,182,0.10)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-200 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 hover:border-[#F9A8D4] motion-reduce:transition-none motion-reduce:transform-none">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-600">
            <Clock aria-hidden="true" className="w-4 h-4 text-[#BE185D]" />
            <span>Thời gian học chủ động</span>
          </div>
          <p className="text-2xl font-black text-gray-900 tabular-nums">
            {formatDurationMs(data.activeMs)}
          </p>
          <p className="text-xs text-gray-600 tabular-nums">
            {formatComparisonDelta(data.comparison.activeMs, 'ms')}
          </p>
          {avgActiveMsPerDay !== null && (
            <p className="text-xs text-gray-500 tabular-nums">
              Trung bình: {formatDurationMs(avgActiveMsPerDay)}/ngày ({daySpan} ngày)
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#FCE7F3] bg-white p-4 space-y-1.5 shadow-[0_2px_12px_-4px_rgba(244,114,182,0.10)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-200 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 hover:border-[#F9A8D4] motion-reduce:transition-none motion-reduce:transform-none">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-600">
            <CalendarDays aria-hidden="true" className="w-4 h-4 text-[#BE185D]" />
            <span>Ngày thực học</span>
          </div>
          <p className="text-2xl font-black text-gray-900 tabular-nums">
            {data.learningDays} ngày
          </p>
          <p className="text-xs text-gray-600 tabular-nums">
            {formatComparisonDelta(data.comparison.learningDays, 'days')}
          </p>
          <p className="text-xs text-gray-500 tabular-nums">
            Tổng cộng dồn: {data.totalLearningDays} ngày thực học
          </p>
        </div>
      </div>

      {/* Server Level Progress + Streak & Freeze */}
      <div data-motion-reveal="" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Level Progress (verbatim from server) */}
        <div className="rounded-2xl border border-[#FCE7F3] bg-white p-4 sm:p-5 space-y-3 shadow-[0_2px_12px_-4px_rgba(244,114,182,0.10)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-200 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 hover:border-[#F9A8D4] motion-reduce:transition-none motion-reduce:transform-none">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Tiến độ cấp độ</h3>
              <p className="text-xs text-gray-600">
                Tổng XP tích lũy trọn đời: <strong className="text-gray-900 tabular-nums">{totalXp} XP</strong>
              </p>
            </div>
            <span className="inline-flex items-center rounded-full border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-1 text-sm font-black text-[#BE185D] tabular-nums">
              Lv.{level}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Tiến độ cấp độ"
            aria-valuenow={xpIntoLevel}
            aria-valuemin={0}
            aria-valuemax={levelSpan}
            aria-valuetext={`${xpIntoLevel}/${levelSpan} XP, còn thiếu ${xpToNextLevel} XP lên Lv.${level + 1}`}
            className="h-2.5 w-full overflow-hidden rounded-full bg-[#FCE7F3]"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#DB2777] via-[#ED4F8E] to-[#F472B6] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-reduce:transition-none"
              style={{ transform: `scaleX(${levelPct / 100})` }}
            />
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-gray-600 tabular-nums">
            <span className="font-bold text-gray-900">
              {xpIntoLevel}/{levelSpan} XP
            </span>
            <span>
              Còn thiếu <strong className="text-gray-900">{xpToNextLevel} XP</strong> lên Lv.{level + 1}
            </span>
          </div>
        </div>

        {/* Streak & Freeze (never fabricate 0 if baselineReady === false) */}
        <div className="rounded-2xl border border-[#FCE7F3] bg-white p-4 sm:p-5 space-y-3 shadow-[0_2px_12px_-4px_rgba(244,114,182,0.10)] motion-safe:transition-[transform,box-shadow,border-color] motion-safe:duration-200 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 hover:border-[#F9A8D4] motion-reduce:transition-none motion-reduce:transform-none">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-gray-900">Chuỗi ngày học & Freeze</h3>
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 tabular-nums">
              <Snowflake aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{data.freezeCount} Freeze</span>
            </span>
          </div>

          {!data.baselineReady ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <HelpCircle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-slate-600" />
              <div className="space-y-1">
                <p className="font-semibold text-slate-900">
                  Chuỗi học: Chưa xác định (chưa đủ dữ liệu nền)
                </p>
                <p>
                  Hệ thống đang hoàn thiện mốc lịch sử tin cậy và không hiển thị số 0 giả định.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#FCE7F3] bg-[#FFFDFD] p-3">
                <p className="text-xs text-gray-600 flex items-center gap-1.5">
                  <Flame aria-hidden="true" className="w-3.5 h-3.5 text-[#DB2777]" />
                  <span>Chuỗi hiện tại</span>
                </p>
                <p className="mt-1 text-lg font-black text-gray-900 tabular-nums">
                  {data.currentStreak !== null ? `${data.currentStreak} ngày` : 'Chưa rõ'}
                </p>
              </div>
              <div className="rounded-xl border border-[#FCE7F3] bg-[#FFFDFD] p-3">
                <p className="text-xs text-gray-600 flex items-center gap-1.5">
                  <Shield aria-hidden="true" className="w-3.5 h-3.5 text-[#BE185D]" />
                  <span>Kỷ lục chuỗi</span>
                </p>
                <p className="mt-1 text-lg font-black text-gray-900 tabular-nums">
                  {data.longestStreak !== null ? `${data.longestStreak} ngày` : 'Chưa rõ'}
                </p>
              </div>
            </div>
          )}

          {data.freezeProgress !== null && (
            <p className="text-xs text-gray-600 tabular-nums">
              Tích lũy nhận Freeze mới: <strong className="text-gray-900">{data.freezeProgress}/7 ngày thực học</strong> (ngày Freeze không cộng vào mốc này).
            </p>
          )}
        </div>
      </div>

      {/* Heatmap with Text Legend (outer container reveal only; no per-cell animation) */}
      <div
        data-motion-reveal=""
        className="rounded-2xl border border-[#FCE7F3] bg-white p-4 sm:p-5 space-y-3.5 shadow-[0_2px_12px_-4px_rgba(244,114,182,0.10)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Lịch sử ngày học</h3>
            <p className="text-xs text-gray-600">
              Phân biệt rõ ngày thực học, ngày được bảo vệ (Freeze/sự cố), đang xác nhận và chưa rõ dữ liệu.
            </p>
          </div>
        </div>

        {data.heatmap.length === 0 ? (
          <p className="text-xs text-gray-600 py-2">Chưa có dữ liệu lịch sử ngày học.</p>
        ) : (
          <ul
            aria-label="Biểu đồ ngày học"
            className="grid grid-cols-4 sm:grid-cols-7 gap-2"
          >
            {data.heatmap.map((cell) => {
              const meta = HEATMAP_STATE_META[cell.state];
              const minutesText =
                cell.state === 'unknown'
                  ? 'Chưa rõ thời lượng'
                  : formatDurationMs(cell.activeMs);
              return (
                <li
                  key={cell.day}
                  title={`${formatShortDate(cell.day)} · ${meta.label} · ${minutesText}`}
                  aria-label={`${formatShortDate(cell.day)}: ${meta.label}, ${minutesText}`}
                  className={`rounded-xl border px-2 py-2 text-center space-y-0.5 ${meta.cellClass}`}
                >
                  <span className="block text-[11px] font-bold tabular-nums">
                    {formatShortDate(cell.day)}
                  </span>
                  <span className="block text-xs font-semibold leading-tight">
                    <span aria-hidden="true" className="mr-0.5">{meta.shortMark}</span>
                    <span>{meta.label}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {/* Text Legend (never rely on color alone) */}
        <div
          aria-label="Chú giải trạng thái ngày học"
          className="flex flex-wrap gap-2 pt-2 border-t border-[#FCE7F3]"
        >
          {(
            ['learned', 'protected', 'protected_incident', 'pending', 'missed', 'unknown'] as const
          ).map((stateKey) => {
            const meta = HEATMAP_STATE_META[stateKey];
            return (
              <span
                key={stateKey}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.legendClass}`}
              >
                <span aria-hidden="true">{meta.shortMark}</span>
                <span>{meta.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Independent Feature & Focus Charts (BR-TIME-03: never summed together) */}
      <div data-motion-reveal="" data-motion-period-panel="" className="space-y-2.5">
        <div className="flex items-center gap-2">
          <BarChart3 aria-hidden="true" className="w-4 h-4 text-[#BE185D]" />
          <h3 className="text-sm font-bold text-gray-900">Phân bổ thời gian theo hai trục độc lập</h3>
        </div>
        <p className="text-xs text-gray-600">
          Hai biểu đồ bên dưới thể hiện cùng tổng thời gian học chủ động theo hai góc nhìn khác nhau — không cộng gộp hai trục với nhau.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <AxisBreakdownCard
            title="Theo hoạt động"
            subtitle="Phân bổ theo tính năng bạn đã học"
            items={data.featureTotals}
            labelMap={FEATURE_LABELS}
            barColorClass="bg-gradient-to-r from-[#DB2777] to-[#F472B6]"
          />
          <AxisBreakdownCard
            title="Theo trọng tâm học"
            subtitle="Phân bổ theo kỹ năng / nội dung trọng tâm"
            items={data.focusTotals}
            labelMap={FOCUS_LABELS}
            barColorClass="bg-gradient-to-r from-[#9D174D] to-[#EC4899]"
          />
        </div>
      </div>

      {/* Goals Read-Only Summary (editing lives in GoalSettings) */}
      <div
        data-motion-reveal=""
        className="rounded-2xl border border-[#FCE7F3] bg-[#FFFDFD] p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Target aria-hidden="true" className="w-4 h-4 text-[#BE185D]" />
          <h3 className="text-sm font-bold text-gray-900">Mục tiêu hiện tại</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <GoalSummaryItem
            heading="Mục tiêu ngày"
            goal={data.dayGoal}
            newWordsSupported={data.newWordsSupported}
          />
          <GoalSummaryItem
            heading="Mục tiêu tuần này"
            goal={data.weekGoal}
            newWordsSupported={data.newWordsSupported}
          />
          <GoalSummaryItem
            heading="Kế hoạch tuần tới"
            goal={data.nextWeekGoal}
            newWordsSupported={data.newWordsSupported}
          />
        </div>
      </div>
    </section>
  );
}

export default PersonalProgress;
