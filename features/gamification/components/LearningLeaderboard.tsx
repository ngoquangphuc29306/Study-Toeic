'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSlidingIndicator } from './useSlidingIndicator';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Clock,
  Crown,
  Flame,
  Lock,
  Medal,
  Minus,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type { ProgressPeriod } from '../types';
import type {
  CommunityPerson,
  LearningLeaderboardData,
  RankingCriterion,
  RankingEntry,
} from '../communityTypes';

export interface LearningLeaderboardProps {
  data: LearningLeaderboardData | null;
  loading: boolean;
  error: string | null;
  criterion?: RankingCriterion;
  period?: ProgressPeriod;
  onFilter: (criterion: RankingCriterion, period: ProgressPeriod) => void;
  onMore: () => void;
  onRetry: () => void;
  onPrivacy: () => void;
  accessExpired?: boolean;
}

const CRITERION_OPTIONS: readonly {
  value: RankingCriterion;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  { value: 'xp', label: 'XP', icon: Sparkles },
  { value: 'time', label: 'Thời gian học', icon: Clock },
  { value: 'regularity', label: 'Đều đặn', icon: Flame },
];

const PERIOD_OPTIONS: readonly { value: ProgressPeriod; label: string }[] = [
  { value: 'day', label: 'Hôm nay' },
  { value: 'week', label: 'Tuần này' },
  { value: 'month', label: 'Tháng này' },
  { value: 'all', label: 'Tất cả' },
];

function getInitials(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatOfficialSeconds(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} giờ`);
  if (minutes > 0) parts.push(`${minutes} phút`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds} giây`);
  return parts.join(' ');
}

function getRegularityMetricLabel(period: ProgressPeriod): string {
  switch (period) {
    case 'day':
      return 'Chuỗi hiện tại (hôm nay)';
    case 'week':
      return 'Ngày thực học trong tuần';
    case 'month':
      return 'Ngày thực học trong tháng';
    case 'all':
      return 'Chuỗi dài nhất';
  }
}

function formatRankingValue(
  value: number,
  criterion: RankingCriterion,
  period: ProgressPeriod,
): string {
  if (criterion === 'xp') {
    return `${value.toLocaleString('vi-VN')} XP`;
  }
  if (criterion === 'time') {
    return formatOfficialSeconds(value);
  }
  if (period === 'day') {
    return `${value.toLocaleString('vi-VN')} ngày chuỗi`;
  }
  if (period === 'all') {
    return `${value.toLocaleString('vi-VN')} ngày kỷ lục`;
  }
  return `${value.toLocaleString('vi-VN')} ngày học`;
}

function formatAsOfTime(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(parsed);
  } catch {
    return iso;
  }
}

function PersonAvatar({
  person,
  size = 'md',
}: {
  person: CommunityPerson;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);
  const sizeClass =
    size === 'lg'
      ? 'h-20 w-20 text-2xl sm:h-24 sm:w-24'
      : size === 'sm'
        ? 'h-9 w-9 text-xs'
        : 'h-10 w-10 text-xs';

  const hasValidAvatar = Boolean(person.avatarUrl && person.avatarUrl.trim().length > 0 && !imgError);

  if (hasValidAvatar) {
    return (
      <img
        src={person.avatarUrl!}
        alt={`Ảnh đại diện của ${person.displayName}`}
        onError={() => setImgError(true)}
        data-avatar="true" className={`${sizeClass} shrink-0 rounded-full border border-line object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      data-avatar="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-tint font-semibold text-accent-text`}
    >
      {getInitials(person.displayName)}
    </span>
  );
}

function RankDeltaBadge({ delta }: { delta: number | null }) {
  if (delta === null) return null;
  if (delta > 0) {
    return (
      <span
        className="inline-flex items-center gap-0.5 rounded-full bg-ok-bg px-2 py-0.5 text-xs font-medium text-ok-text border border-ok-text/30 tabular-nums"
        aria-label={`Tăng ${delta} hạng`}
      >
        <ArrowUp className="h-3 w-3" aria-hidden={true} />
        +{delta}
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span
        className="inline-flex items-center gap-0.5 rounded-full bg-tint px-2 py-0.5 text-xs font-medium text-ink-2 border border-line tabular-nums"
        aria-label={`Giảm ${Math.abs(delta)} hạng`}
      >
        <ArrowDown className="h-3 w-3" aria-hidden={true} />
        {delta}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full bg-canvas-2 px-2 py-0.5 text-xs font-medium text-ink-2 border border-line"
      aria-label="Giữ nguyên hạng"
    >
      <Minus className="h-3 w-3" aria-hidden={true} />
      0
    </span>
  );
}

export function LearningLeaderboard({
  data,
  loading,
  error,
  criterion = 'xp',
  period = 'week',
  onFilter,
  onMore,
  onRetry,
  onPrivacy,
  accessExpired = false,
}: LearningLeaderboardProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  // One-time restrained entrance — never re-runs on asOf updates to prevent row jumps
  useEffect(() => {
    if (hasRevealedRef.current || !sectionRef.current) return;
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
  }, [prefersReducedMotion]);

  const activeCriterion = criterion;
  const activePeriod = period;
  const { containerRef: criterionRef, indicatorStyle: criterionIndicator, indicatorAnimated: criterionAnimated } =
    useSlidingIndicator<HTMLDivElement>(activeCriterion);
  const { containerRef: periodRef, indicatorStyle: periodIndicator, indicatorAnimated: periodAnimated } =
    useSlidingIndicator<HTMLDivElement>(activePeriod);

  // Fail-closed: hide all identities/numbers on accessExpired, error, or updating status
  const isHiddenByState =
    accessExpired || Boolean(error) || (loading && !data) || data?.status === 'updating';

  const { topEntries, remainingEntries, isDistinctPodium, topRankGroups } = useMemo(() => {
    if (!data || isHiddenByState) {
      return {
        topEntries: [] as RankingEntry[],
        remainingEntries: [] as RankingEntry[],
        isDistinctPodium: false,
        topRankGroups: [] as { rank: number; entries: RankingEntry[] }[],
      };
    }

    const seenTopIds = new Set<string>();
    const mergedTop: RankingEntry[] = [];
    for (const item of data.top) {
      if (item.rank <= 3 && !seenTopIds.has(item.entryId)) {
        seenTopIds.add(item.entryId);
        mergedTop.push(item);
      }
    }
    for (const item of data.entries) {
      if (item.rank <= 3 && !seenTopIds.has(item.entryId)) {
        seenTopIds.add(item.entryId);
        mergedTop.push(item);
      }
    }

    const rest: RankingEntry[] = [];
    const seenRestIds = new Set<string>(seenTopIds);
    for (const item of data.entries) {
      if (!seenRestIds.has(item.entryId)) {
        seenRestIds.add(item.entryId);
        rest.push(item);
      }
    }

    const rankCounts = new Map<number, RankingEntry[]>();
    for (const entry of mergedTop) {
      const bucket = rankCounts.get(entry.rank) ?? [];
      bucket.push(entry);
      rankCounts.set(entry.rank, bucket);
    }

    const distinct123 = mergedTop.length > 0 && [...rankCounts.values()].every(entries => entries.length === 1);

    const sortedGroups = [...rankCounts.entries()]
      .sort(([a], [b]) => a - b)
      .map(([rank, entries]) => ({ rank, entries }));

    return {
      topEntries: mergedTop,
      remainingEntries: rest,
      isDistinctPodium: distinct123,
      topRankGroups: sortedGroups,
    };
  }, [data, isHiddenByState]);

  const formattedAsOf = data && !isHiddenByState ? formatAsOfTime(data.asOf) : null;
  const regularityContextLabel =
    activeCriterion === 'regularity' ? getRegularityMetricLabel(activePeriod) : null;

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="min-w-0 space-y-5 text-ink"
    >
      {/* Header & Filter Bar */}
      <div data-motion-reveal className="space-y-4">
        <h2 id={headingId} className="sr-only">Bảng xếp hạng học tập</h2>
        {regularityContextLabel && <p className="text-sm text-ink-2">Tiêu chí đang xem: <span className="font-semibold text-accent-text">{regularityContextLabel}</span></p>}
        {formattedAsOf && <p className="sr-only">Cập nhật lúc {formattedAsOf}</p>}

        {/* Criterion & Period Filters */}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div
            ref={criterionRef}
            role="group"
            aria-label="Chọn tiêu chí xếp hạng"
            className="relative flex flex-wrap items-center gap-1 self-start rounded-2xl bg-tint/60 p-1"
          >
            {criterionIndicator && (
              <span
                aria-hidden="true"
                style={criterionIndicator}
                className={`pointer-events-none absolute left-0 top-1 bottom-1 rounded-xl bg-accent ${
                  criterionAnimated
                    ? 'motion-safe:transition-[transform,width] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]'
                    : ''
                } motion-reduce:transition-none`}
              />
            )}
            {CRITERION_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = activeCriterion === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onFilter(opt.value, activePeriod)}
                  className={`toeic-pressable relative z-10 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold motion-safe:transition-colors motion-safe:duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 cursor-pointer ${
                    isSelected ? 'text-on-accent' : 'text-ink hover:text-accent-text'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden={true} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div
            ref={periodRef}
            role="group"
            aria-label="Chọn kỳ xếp hạng"
            className="relative flex flex-wrap items-center gap-1 self-start rounded-2xl bg-tint/60 p-1"
          >
            {periodIndicator && (
              <span
                aria-hidden="true"
                style={periodIndicator}
                className={`pointer-events-none absolute left-0 top-1 bottom-1 rounded-xl bg-surface shadow-[0_1px_3px_rgba(157,23,77,0.18)] ${
                  periodAnimated
                    ? 'motion-safe:transition-[transform,width] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]'
                    : ''
                } motion-reduce:transition-none`}
              />
            )}
            {PERIOD_OPTIONS.map((opt) => {
              const isSelected = activePeriod === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onFilter(activeCriterion, opt.value)}
                  className={`toeic-pressable relative z-10 inline-flex min-h-[44px] items-center rounded-xl px-3 py-2 text-xs font-bold motion-safe:transition-colors motion-safe:duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 cursor-pointer ${
                    isSelected ? 'text-accent-text' : 'text-ink-2 hover:text-accent-text'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Fail-closed states: Access Expired / Error / Loading / Updating */}
      {accessExpired ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-tint p-6 text-center space-y-3"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-accent-text border border-line">
            <Lock className="h-6 w-6" aria-hidden={true} />
          </div>
          <h3 className="text-base font-semibold text-ink">
            Phiên truy cập bảng xếp hạng đã hết hạn
          </h3>
          <p className="mx-auto max-w-md text-sm text-ink-2">
            Dữ liệu cộng đồng tạm ẩn để bảo vệ quyền riêng tư của bạn và người học khác. Bạn có thể
            tải lại hoặc kiểm tra cài đặt quyền riêng tư.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={onRetry}
              className="toeic-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <RefreshCw className="h-4 w-4" aria-hidden={true} />
              Tải lại
            </button>
            <button
              type="button"
              onClick={onPrivacy}
              className="toeic-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-accent-text hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <Shield className="h-4 w-4" aria-hidden={true} />
              Kiểm tra quyền riêng tư
            </button>
          </div>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-fg/30 bg-rose-bg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-fg mt-0.5" aria-hidden={true} />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-rose-fg">
                Chưa thể tải bảng xếp hạng lúc này
              </p>
              <p className="text-sm text-rose-fg">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-fg/30 bg-surface px-4 py-2 text-sm font-semibold text-rose-fg hover:bg-rose-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden={true} />
            Thử lại
          </button>
        </div>
      ) : loading && !data ? (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="rounded-2xl border border-line bg-canvas p-6 space-y-4"
        >
          <p className="text-sm font-medium text-ink-2">Đang tải bảng xếp hạng học tập...</p>
          <div className="space-y-2.5" aria-hidden="true">
            <div className="h-14 rounded-xl bg-tint/60" />
            <div className="h-14 rounded-xl bg-tint/40" />
            <div className="h-14 rounded-xl bg-tint/30" />
          </div>
        </div>
      ) : data?.status === 'updating' ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-no-text/30 bg-no-bg p-6 text-center space-y-3"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-no-text border border-no-text/30">
            <RefreshCw className="h-5 w-5" aria-hidden={true} />
          </div>
          <h3 className="text-base font-semibold text-no-text">
            Bảng xếp hạng đang được cập nhật
          </h3>
          <p className="mx-auto max-w-md text-sm text-no-text">
            Hệ thống đang đồng bộ lại thứ hạng mới nhất để đảm bảo công bằng và quyền riêng tư. Dữ
            liệu sẽ hiển thị trở lại ngay khi hoàn tất.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-no-text/30 bg-surface px-4 py-2 text-sm font-semibold text-no-text hover:bg-no-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden={true} />
            Làm mới
          </button>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Leading ranks use the same podium for every metric; tied learners share a group. */}
          {topEntries.length === 0 && remainingEntries.length === 0 ? (
            <div className="rounded-2xl border border-line bg-canvas p-6 text-center space-y-2">
              <p className="text-base font-semibold text-ink">
                Chưa có người học nào trong bảng kỳ này
              </p>
              <p className="text-sm text-ink-2">
                Khi có người học bật công khai và hoàn thành lượt học hợp lệ, bảng sẽ hiển thị tại
                đây.
              </p>
            </div>
          ) : (
            <div data-section="leaderboard-rankings" className="space-y-5">
              {topEntries.length > 0 && (
                <div className="space-y-3">
                  <h3 className="sr-only text-base font-bold text-ink flex items-center gap-2">
                    <Crown className="h-4 w-4 text-no-text" aria-hidden={true} />
                    Nhóm dẫn đầu (Hạng 1–3)
                  </h3>

                  {isDistinctPodium ? (
                    <ol
                      data-layout="podium"
                      aria-label="Bục vinh danh hạng 1 đến 3"
                      className="grid grid-cols-3 items-end gap-2 rounded-[1.75rem] border border-line bg-gradient-to-b from-surface via-surface to-tint/40 px-3 pb-0 pt-7 shadow-[0_10px_28px_rgba(236,72,153,0.06)] sm:gap-5 sm:px-8"
                    >
                      {topEntries
                        .slice()
                        .sort((a, b) => a.rank - b.rank)
                        .map((entry) => {
                          const isFirst = entry.rank === 1;
                          const isSecond = entry.rank === 2;
                          const orderClass = isFirst
                            ? 'col-start-2 row-start-1 [&_[data-avatar]]:ring-amber-400 [&_[data-avatar]]:h-24 [&_[data-avatar]]:w-24 sm:[&_[data-avatar]]:h-28 sm:[&_[data-avatar]]:w-28'
                            : isSecond
                              ? 'col-start-1 row-start-1 [&_[data-avatar]]:ring-slate-400/80 dark:[&_[data-avatar]]:ring-slate-300/60'
                              : 'col-start-3 row-start-1 [&_[data-avatar]]:ring-orange-400/80';
                          const badgeTone = isFirst
                            ? 'border-amber-400/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : isSecond
                              ? 'border-slate-400/35 bg-slate-500/12 text-slate-700 dark:text-slate-200'
                              : 'border-orange-400/35 bg-orange-500/12 text-orange-700 dark:text-orange-300';
                          const pedestalTone = isFirst
                            ? 'h-20 sm:h-24 border-amber-400/35 bg-gradient-to-b from-amber-400/20 via-amber-400/10 to-transparent text-amber-600/35 dark:text-amber-300/30'
                            : isSecond
                              ? 'h-14 sm:h-16 border-slate-400/30 bg-gradient-to-b from-slate-400/15 via-slate-400/5 to-transparent text-slate-500/30 dark:text-slate-300/25'
                              : 'h-10 sm:h-12 border-orange-400/30 bg-gradient-to-b from-orange-400/15 via-orange-400/5 to-transparent text-orange-600/30 dark:text-orange-300/25';

                          return (
                            <li
                              key={entry.entryId}
                              style={{ '--i': entry.rank } as React.CSSProperties}
                              className={`gm-rise flex min-w-0 flex-col items-center text-center ${orderClass}`}
                            >
                              <div className="space-y-2.5 pb-3">
                                <div className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-extrabold tabular-nums ${badgeTone}`}>
                                  {isFirst ? (
                                    <Crown className="h-3.5 w-3.5" aria-hidden={true} />
                                  ) : (
                                    <Medal className="h-3.5 w-3.5" aria-hidden={true} />
                                  )}
                                  Hạng {entry.rank}
                                </div>
                                <div className="flex justify-center [&>span]:ring-4 [&>img]:ring-4 [&>span]:ring-offset-4 [&>img]:ring-offset-4 [&>span]:ring-offset-surface [&>img]:ring-offset-surface">
                                  <PersonAvatar person={entry} size="lg" />
                                </div>
                                <div className="min-w-0 px-1">
                                  <p className="truncate text-sm font-black text-ink">
                                    {entry.displayName}
                                  </p>
                                  <p className="text-xs font-semibold text-ink-2 tabular-nums">
                                    Lv.{entry.level}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center justify-center gap-1.5">
                                  <span className="min-w-0 text-sm sm:text-base font-black text-accent-text tabular-nums">
                                    {formatRankingValue(entry.value, activeCriterion, activePeriod)}
                                  </span>
                                  <RankDeltaBadge delta={entry.delta} />
                                </div>
                              </div>
                              <div
                                aria-hidden="true"
                                className={`flex w-full items-center justify-center rounded-t-2xl border border-b-0 font-black text-2xl sm:text-3xl select-none ${pedestalTone}`}
                              >
                                {entry.rank}
                              </div>
                            </li>
                          );
                        })}
                    </ol>
                  ) : (
                    <div
                      data-layout="tie-groups"
                      aria-label="Nhóm thẻ đồng hạng dẫn đầu"
                      className="space-y-3"
                    >
                      {topRankGroups.map((group) => {
                        const isTie = group.entries.length > 1;
                        return (
                          <div
                            key={group.rank}
                            style={{ '--i': group.rank } as React.CSSProperties}
                            className="gm-rise rounded-2xl border border-line bg-canvas p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-3 py-1 text-xs font-bold text-accent-text tabular-nums">
                                <Medal className="h-3.5 w-3.5" aria-hidden={true} />
                                {isTie
                                  ? `Đồng hạng ${group.rank} · ${group.entries.length} người`
                                  : `Hạng ${group.rank}`}
                              </span>
                              <span className="text-xs font-semibold text-accent-text tabular-nums">
                                {formatRankingValue(
                                  group.entries[0].value,
                                  activeCriterion,
                                  activePeriod,
                                )}
                              </span>
                            </div>
                            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              {group.entries.map((entry) => (
                                <li
                                  key={entry.entryId}
                                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <PersonAvatar person={entry} />
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-bold text-ink">
                                        {entry.displayName}
                                      </p>
                                      <p className="text-xs text-ink-2 tabular-nums">
                                        Lv.{entry.level}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex max-w-[45%] flex-wrap items-center justify-end gap-2 text-right">
                                    <RankDeltaBadge delta={entry.delta} />
                                    <span className="text-sm font-semibold text-accent-text tabular-nums">
                                      {formatRankingValue(
                                        entry.value,
                                        activeCriterion,
                                        activePeriod,
                                      )}
                                    </span>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 3. REMAINING ENTRIES LIST */}
              {remainingEntries.length > 0 && (
                <div className="space-y-0">
                  <h3 className="sr-only text-sm font-bold uppercase tracking-wide text-ink-2">
                    Danh sách tiếp theo
                  </h3>
                  <div aria-hidden="true" className="grid grid-cols-[3rem_1fr_auto] gap-3 rounded-t-2xl border border-line bg-tint/40 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-ink-2"><span>Hạng</span><span>Học viên / Cấp độ</span><span>{activeCriterion === 'xp' ? 'XP' : activeCriterion === 'time' ? 'Thời gian' : 'Đều đặn'}</span></div>
                  <ol className="overflow-hidden rounded-b-2xl border border-t-0 border-line divide-y divide-line" aria-label="Danh sách xếp hạng tiếp theo">
                    {remainingEntries.map((entry, entryIndex) => {
                      const isMe = data.me?.entryId === entry.entryId;
                      return (
                        <li
                          key={entry.entryId}
                          style={{ '--i': entryIndex } as React.CSSProperties}
                          className={`gm-rise flex items-center justify-between gap-3 px-4 py-3 ${
                            isMe
                              ? 'border-accent bg-tint'
                              : 'border-line bg-surface'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-10 text-sm font-bold text-ink-2 tabular-nums">
                              #{entry.rank}
                            </span>
                            <PersonAvatar person={entry} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-ink">
                                {entry.displayName}
                                {isMe ? ' (Bạn)' : ''}
                              </p>
                              <p className="text-xs text-ink-2 tabular-nums">
                                Lv.{entry.level}
                              </p>
                            </div>
                          </div>
                          <div className="flex max-w-[45%] flex-wrap items-center justify-end gap-2 text-right">
                            <RankDeltaBadge delta={entry.delta} />
                            <span className="text-sm font-bold text-ink tabular-nums">
                              {formatRankingValue(entry.value, activeCriterion, activePeriod)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Explicit Pagination */}
              {data.nextCursor !== null && (
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={onMore}
                    className="toeic-pressable inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-accent-text hover:bg-tint disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                  >
                    {loading ? 'Đang tải thêm...' : 'Xem thêm'}
                  </button>
                </div>
              )}
            </div>
          )}
          {/* 1. PERSONAL + NEARBY SECTION (ALWAYS BEFORE TOP) */}
          <div
            data-motion-reveal
            data-section="personal-standing"
            aria-label="Vị trí của bạn"
            className="rounded-2xl border border-line bg-tint p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-accent-text flex items-center gap-2">
                <Users className="h-4 w-4 text-accent-text" aria-hidden={true} />
                Vị trí của bạn
              </h3>
              <span className="text-xs text-ink-2">
                Bảng cập nhật định kỳ, giữ nguyên thứ tự khi bạn đang xem
              </span>
            </div>

            {!data.participating ? (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-line bg-surface p-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">
                    Bạn đang học ở chế độ riêng tư
                  </p>
                  <p className="text-sm text-ink-2">
                    Tiến bộ cá nhân của bạn vẫn được ghi nhận đầy đủ. Bạn có thể bật tham gia bảng
                    xếp hạng bất cứ lúc nào nếu muốn xuất hiện cùng cộng đồng.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onPrivacy}
                  className="toeic-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                >
                  <Shield className="h-4 w-4" aria-hidden={true} />
                  Mở cài đặt quyền riêng tư
                </button>
              </div>
            ) : data.me ? (
              <div className="space-y-3">
                <div className="rounded-2xl border-2 border-accent bg-surface p-4 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex min-w-[3rem] items-center justify-center rounded-xl bg-tint px-2.5 py-1.5 text-sm font-black text-accent-text tabular-nums">
                        #{data.me.rank}
                      </span>
                      <PersonAvatar person={data.me} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">
                          {data.me.displayName}{' '}
                          <span className="ml-1 rounded-full bg-tint px-2 py-0.5 text-xs font-semibold text-accent-text">
                            Bạn
                          </span>
                        </p>
                        <p className="text-xs text-ink-2 tabular-nums">Lv.{data.me.level}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <RankDeltaBadge delta={data.me.delta} />
                      <span className="text-sm font-black text-accent-text tabular-nums">
                        {formatRankingValue(data.me.value, activeCriterion, activePeriod)}
                      </span>
                    </div>
                  </div>
                  {(() => {
                    const pool = [...data.nearby, ...data.entries, ...data.top];
                    const above = pool.find(
                      (peer) => peer.rank === data.me!.rank - 1 && peer.value > data.me!.value,
                    );
                    if (!above) return null;
                    const gap = above.value - data.me!.value;
                    const progressPct = Math.min(96, Math.max(8, Math.round((data.me!.value / above.value) * 100)));
                    return (
                      <div className="rounded-xl border border-line bg-canvas-2/70 px-3.5 py-2.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-ink-2">
                            Còn thiếu <strong className="font-extrabold text-accent-text tabular-nums">{formatRankingValue(gap, activeCriterion, activePeriod)}</strong> để vượt <strong className="text-ink">{above.displayName}</strong> lên Hạng #{above.rank}
                          </span>
                          <span className="font-bold text-accent-text tabular-nums">{progressPct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-tint">
                          <div
                            className="h-full rounded-full bg-accent transition-[width] duration-500"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {data.nearby.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-2">
                      Người học gần hạng bạn
                    </p>
                    <ol className="space-y-1.5" aria-label="Người học gần hạng bạn">
                      {data.nearby.map((peer) => {
                        const isMe = data.me?.entryId === peer.entryId;
                        return (
                          <li
                            key={peer.entryId}
                            className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm ${
                              isMe
                                ? 'border border-accent bg-tint font-semibold text-accent-text'
                                : 'border border-line bg-surface text-ink'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 text-xs font-bold text-ink-2 tabular-nums">
                                #{peer.rank}
                              </span>
                              <PersonAvatar person={peer} size="sm" />
                              <div className="min-w-0">
                                <span className="truncate block">
                                  {peer.displayName}
                                  {isMe ? ' (Bạn)' : ''}
                                </span>
                                <span className="text-xs text-ink-2 tabular-nums">
                                  Lv.{peer.level}
                                </span>
                              </div>
                            </div>
                            <div className="flex max-w-[45%] flex-wrap items-center justify-end gap-2 text-right">
                              <RankDeltaBadge delta={peer.delta} />
                              <span className="font-semibold text-ink tabular-nums">
                                {formatRankingValue(peer.value, activeCriterion, activePeriod)}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-surface p-4 text-sm text-ink-2">
                Bạn chưa có thành tích đủ điều kiện trong kỳ này. Mọi lượt học hợp lệ sẽ được cập
                nhật vào nhịp đồng bộ tiếp theo.
              </div>
            )}
          </div>


        </div>
      ) : null}
    </section>
  );
}
