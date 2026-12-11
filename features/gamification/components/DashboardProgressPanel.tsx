// Lucian UX/UI Prompt #047 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#047
// Lucian UX/UI Prompt #014 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#014
'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Compass,
  Flame,
  Gamepad2,
  GitCompareArrows,
  GraduationCap,
  Layers,
  RefreshCw,
  Target,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { createPersonalPreviewService, PersonalPreviewAccessError } from '../services/personalPreviewService';
import type { LearningGoal, PersonalProgressData, ProgressPeriod } from '../types';
import './lucian-progress.css';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

const PERIODS: readonly { value: ProgressPeriod; label: string }[] = [
  { value: 'day', label: 'Hôm nay' },
  { value: 'week', label: 'Tuần này' },
  { value: 'month', label: 'Tháng này' },
  { value: 'all', label: 'Tất cả' },
];

interface FeatureMeta {
  key: string;
  label: string;
  ctaLabel: string;
  href: string;
  Icon: LucideIcon;
  tone: string;
  ctaColor: string;
}

const FEATURE_CARDS: readonly FeatureMeta[] = [
  {
    key: 'flashcards',
    label: 'Flashcard & Từ vựng',
    ctaLabel: 'Học từ',
    href: '/app?tab=flashcard',
    Icon: Layers,
    tone: 'bg-tint text-accent-text',
    ctaColor: 'text-accent-text',
  },
  {
    key: 'toeic_practice',
    label: 'Luyện đề TOEIC',
    ctaLabel: 'Luyện đề',
    href: '/app?tab=toeic-tests',
    Icon: GraduationCap,
    tone: 'bg-sky-bg text-sky-fg',
    ctaColor: 'text-sky-fg',
  },
  {
    key: 'synonyms',
    label: 'Từ đồng nghĩa',
    ctaLabel: 'Luyện ngay',
    href: '/app?tab=synonyms',
    Icon: GitCompareArrows,
    tone: 'bg-violet-bg text-violet-fg',
    ctaColor: 'text-violet-fg',
  },
  {
    key: 'games',
    label: 'Game phản xạ',
    ctaLabel: 'Chơi Game',
    href: '/app/games',
    Icon: Gamepad2,
    tone: 'bg-peach-bg text-peach-fg',
    ctaColor: 'text-peach-fg',
  },
  {
    key: 'toeic_exam',
    label: 'Thi thử TOEIC',
    ctaLabel: 'Thi thử',
    href: '/app?tab=toeic-tests',
    Icon: Target,
    tone: 'bg-mint-bg text-mint-fg',
    ctaColor: 'text-mint-fg',
  },
];

const RING_RADIUS = 38;

function formatDuration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}g ${rest}p` : `${hours} giờ`;
}

function formatCompactDuration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}

function goalUnit(metric: LearningGoal['metric']): string {
  return metric === 'active_minutes' ? 'phút' : metric === 'new_words' ? 'từ mới' : 'ngày học';
}

function formatAsOf(asOf: string): string | null {
  const parsed = new Date(asOf);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(parsed);
}

function CountUp({
  value,
  format = (v: number) => String(Math.round(v)),
  className,
}: {
  value: number;
  format?: (value: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const reduced = usePrefersReducedMotion();
  const formatRef = useRef(format);
  useEffect(() => {
    formatRef.current = format;
  });

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const write = (v: number) => {
      node.textContent = formatRef.current(v);
    };
    if (reduced) {
      shown.current = value;
      write(value);
      return;
    }
    const state = { v: shown.current ?? 0 };
    let trigger: ScrollTrigger | undefined;
    const run = () =>
      gsap.to(state, {
        v: value,
        duration: shown.current === null ? 0.95 : 0.55,
        ease: 'power3.out',
        onUpdate: () => {
          shown.current = state.v;
          write(state.v);
        },
        onComplete: () => {
          shown.current = value;
          write(value);
        },
      });
    if (shown.current === null) {
      write(0);
      trigger = ScrollTrigger.create({
        trigger: node,
        start: 'top 95%',
        once: true,
        onEnter: run,
      });
      return () => {
        trigger?.kill();
        gsap.killTweensOf(state);
      };
    }
    const tween = run();
    return () => {
      tween.kill();
    };
  }, [value, reduced]);

  return <span ref={ref} className={className} />;
}

function MissionItem({
  title,
  progressLabel,
  ratio,
  done,
  sublabel,
}: {
  title: string;
  progressLabel: string;
  ratio: number;
  done: boolean;
  sublabel?: string;
}) {
  const clamped = Math.min(1, Math.max(0, ratio));
  return (
    <li className="px-4 py-3.5 transition-colors hover:bg-canvas-2/60">
      <div className="flex items-start gap-3">
        <span className={`u014-check mt-0.5 ${done ? 'is-done' : ''}`} aria-hidden="true">
          <svg viewBox="0 0 18 18">
            <path d="M4.2 9.2l3.1 3.1 6.5-6.6" />
          </svg>
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className={`text-sm font-bold leading-snug ${done ? 'text-ink-2 line-through decoration-ok-dot/70' : 'text-ink'}`}>
              {title}
            </p>
            <span className="shrink-0 text-xs font-extrabold tabular-nums text-ink-2">
              {progressLabel}
            </span>
          </div>
          {sublabel && (
            <p className="text-[11px] font-medium text-ink-3">{sublabel}</p>
          )}
          <div
            role="progressbar"
            aria-label={`${title}: ${progressLabel}`}
            aria-valuenow={Math.round(clamped * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 overflow-hidden rounded-full bg-tint"
          >
            <div
              data-pp-bar={clamped}
              className={`h-full w-full origin-left rounded-full ${done ? 'bg-ok-dot' : 'bg-accent'}`}
              style={{ transform: `scaleX(${clamped})` }}
            />
          </div>
        </div>
      </div>
    </li>
  );
}

function goalMissionProps(
  heading: string,
  goal: LearningGoal | null,
  newWordsSupported: boolean,
) {
  if (!goal || goal.status === 'cancelled') {
    return {
      title: heading,
      progressLabel: 'Chưa đặt',
      ratio: 0,
      done: false,
      sublabel: 'Tự chọn đặt mục tiêu trong trang Chi tiết tiến độ.',
    };
  }
  const unit = goalUnit(goal.metric);
  const unsupported = goal.metric === 'new_words' && !newWordsSupported;
  const progress = goal.progress ?? 0;
  const ratio = goal.progress !== null && goal.target > 0 ? Math.min(1, Math.max(0, progress / goal.target)) : 0;
  const done = !unsupported && !goal.pending && goal.progress !== null && progress >= goal.target;
  return {
    title: heading,
    progressLabel: unsupported
      ? 'Chưa xác minh'
      : goal.pending
      ? 'Đang xác nhận'
      : `${progress}/${goal.target} ${unit}`,
    ratio,
    done,
    sublabel: done ? 'Đã hoàn thành mục tiêu này!' : undefined,
  };
}

export function DashboardProgressPanel({ userId }: { userId: string }) {
  const headingId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const segRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const prevPeriodIndexRef = useRef<number>(0);
  const ringRef = useRef<SVGCircleElement>(null);
  const reduced = usePrefersReducedMotion();
  const service = useMemo(() => createPersonalPreviewService(userId), [userId]);
  const [period, setPeriod] = useState<ProgressPeriod>('day');
  const [data, setData] = useState<PersonalProgressData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load flag for an external fetch
    setLoading(true);
    setError(null);
    service
      .progress(period, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setData(next);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (cause instanceof PersonalPreviewAccessError) setBlocked(true);
        else setError('Chưa thể tải tiến độ học tập lúc này.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [service, period, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  // Lucian #047 elastic segmented knob placement (stretches leading edge, springs trailing edge)
  const placeKnob = useCallback((nextIndex: number, first = false) => {
    const seg = segRef.current;
    const knob = knobRef.current;
    if (!seg || !knob) return;
    const buttons = seg.querySelectorAll<HTMLButtonElement>('.u047-opt');
    const active = buttons[nextIndex];
    if (!active) return;

    const prev = prevPeriodIndexRef.current;
    const dir = first ? 0 : nextIndex > prev ? 1 : nextIndex < prev ? -1 : 0;
    prevPeriodIndexRef.current = nextIndex;

    seg.classList.toggle('go-r', dir > 0);
    seg.classList.toggle('go-l', dir < 0);
    knob.style.setProperty('--l', `${active.offsetLeft}px`);
    knob.style.setProperty('--r', `${Math.max(4, seg.clientWidth - active.offsetLeft - active.offsetWidth)}px`);
  }, []);

  useLayoutEffect(() => {
    const idx = PERIODS.findIndex((p) => p.value === period);
    const first = !knobRef.current?.dataset.ready;
    if (knobRef.current) knobRef.current.dataset.ready = '1';
    placeKnob(idx >= 0 ? idx : 0, first);

    const handleResize = () => placeKnob(idx >= 0 ? idx : 0, true);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [period, placeKnob]);

  // Progress bars grow smoothly whenever values change
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !data || reduced) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-pp-bar]').forEach((bar, index) => {
        const to = Number(bar.dataset.ppBar);
        gsap.fromTo(
          bar,
          { scaleX: 0 },
          { scaleX: to, duration: 0.75, delay: 0.08 + index * 0.05, ease: 'expo.out' },
        );
      });
    }, root);
    return () => ctx.revert();
  }, [data, reduced]);

  // Habit ring (GSAP DrawSVG)
  const habitPct = data ? Math.min(100, Math.round((Math.max(0, data.todayActiveMs) / 300_000) * 100)) : 0;
  useLayoutEffect(() => {
    const ring = ringRef.current;
    if (!ring) return;
    if (reduced) {
      gsap.set(ring, { drawSVG: `0% ${habitPct}%` });
      return;
    }
    const tween = gsap.fromTo(
      ring,
      { drawSVG: '0% 0%' },
      { drawSVG: `0% ${habitPct}%`, duration: 1.0, ease: 'expo.out', delay: 0.12 },
    );
    return () => {
      tween.kill();
    };
  }, [habitPct, reduced, data === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (blocked) return null;

  const featureTotalsMap = new Map((data?.featureTotals ?? []).map((item) => [item.key, item.activeMs]));
  const asOfLabel = data ? formatAsOf(data.asOf) : null;
  const todayMinutes = data ? Math.floor(Math.max(0, data.todayActiveMs) / 60_000) : 0;
  const level = data?.levelProgress;
  const levelSpan = level ? level.xpIntoLevel + level.xpToNextLevel : 0;
  const levelRatio = level && levelSpan > 0 ? Math.min(1, Math.max(0, level.xpIntoLevel / levelSpan)) : 0;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label ?? 'Hôm nay';

  // Mission summaries
  const dayGoalMission = data
    ? goalMissionProps('Mục tiêu ngày', data.dayGoal, data.newWordsSupported)
    : null;
  const weekGoalMission = data
    ? goalMissionProps('Mục tiêu tuần này', data.weekGoal, data.newWordsSupported)
    : null;
  const todayHabitDone = Boolean(data?.todayQualified || todayMinutes >= 5);
  const todayMissionsDone = [todayHabitDone, Boolean(dayGoalMission?.done)].filter(Boolean).length;
  const weekMissionsDone = [Boolean(weekGoalMission?.done), levelRatio >= 1].filter(Boolean).length;
  const totalMissionsDone = todayMissionsDone + weekMissionsDone;
  const overallMissionPct = Math.round((totalMissionsDone / 3) * 100);

  return (
    <section
      ref={rootRef}
      aria-labelledby={headingId}
      aria-busy={loading}
      className="ux-progress rounded-3xl border border-line bg-surface p-5 sm:p-6 shadow-card space-y-5"
    >
      {/* Header Row: Title + Lucian #047 Elastic Segmented Period Control */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <h2 id={headingId} className="text-xl font-extrabold tracking-tight text-ink">
            Tiến độ học tập
          </h2>
          <p className="text-xs font-medium text-ink-2 tabular-nums">
            {periodLabel}
            {asOfLabel ? ` · Cập nhật ${asOfLabel}` : ''}
            {data
              ? ` · ${data.startsOn.slice(8)}/${data.startsOn.slice(5, 7)} – ${data.endsOn.slice(8)}/${data.endsOn.slice(5, 7)}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Lucian #047 Elastic Period Segmented Control */}
          <div
            ref={segRef}
            role="group"
            aria-label="Chọn kỳ thống kê"
            className="u047-seg overflow-x-auto max-w-full"
          >
            <span ref={knobRef} aria-hidden="true" className="u047-knob" />
            {PERIODS.map((option, index) => {
              const selected = period === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPeriod(option.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                      event.preventDefault();
                      const dir = event.key === 'ArrowRight' ? 1 : -1;
                      const nextIdx = (index + dir + PERIODS.length) % PERIODS.length;
                      setPeriod(PERIODS[nextIdx]!.value);
                    }
                  }}
                  className="u047-opt"
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <Link
            href="/app/progress"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-line bg-surface px-3.5 text-xs font-bold text-accent-text transition-colors hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span>Xem chi tiết</span>
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
      </div>

      {/* Error State (no data) */}
      {error && !data && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-fg/30 bg-rose-bg px-4 py-3 text-sm text-rose-fg"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={retry}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-rose-fg/30 bg-surface px-3 text-xs font-bold hover:bg-rose-bg"
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            Thử lại
          </button>
        </div>
      )}

      {/* Initial Loading Skeleton */}
      {!data && !error && (
        <div aria-hidden="true" className="space-y-4">
          <div className="h-28 rounded-2xl bg-tint/70 motion-safe:animate-pulse" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="h-36 rounded-2xl bg-canvas-2 motion-safe:animate-pulse" />
            <div className="h-36 rounded-2xl bg-canvas-2 motion-safe:animate-pulse" />
          </div>
        </div>
      )}

      {data && (
        <>
          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-fg/30 bg-rose-bg px-3.5 py-2 text-sm text-rose-fg"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={retry}
                className="min-h-[36px] cursor-pointer rounded-lg border border-rose-fg/30 bg-surface px-3 text-xs font-bold"
              >
                Thử lại
              </button>
            </div>
          )}

          {/* Row 1: Summary Hero Strip (Ring + 4 Tinted-Icon Metric Tiles) */}
          <div
            className={`grid grid-cols-1 gap-5 rounded-2xl border border-line/70 bg-canvas-2 p-4 sm:p-5 lg:grid-cols-[auto_1fr] lg:items-center transition-opacity duration-200 ${
              loading ? 'opacity-70' : ''
            }`}
          >
            {/* Habit Ring + Summary CTA */}
            <div className="flex items-center gap-4">
              <div className="relative size-[88px] shrink-0">
                <svg viewBox="0 0 92 92" className="size-full -rotate-90" aria-hidden="true">
                  <circle cx="46" cy="46" r={RING_RADIUS} fill="none" className="stroke-tint-2" strokeWidth="8.5" />
                  <circle
                    ref={ringRef}
                    cx="46"
                    cy="46"
                    r={RING_RADIUS}
                    fill="none"
                    className="stroke-accent"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                  />
                </svg>
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center"
                  role="img"
                  aria-label={`Thói quen hôm nay: ${Math.min(todayMinutes, 5)}/5 phút`}
                >
                  <span className="text-lg font-black leading-none text-ink tabular-nums">
                    {habitPct}%
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-ink-2">thói quen</span>
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <p className="text-sm font-extrabold text-ink">
                    Đã xong {Math.min(totalMissionsDone, 3)}/3 mốc ({Math.min(100, overallMissionPct)}%)
                  </p>
                  <p className="text-xs text-ink-2">
                    {data.todayQualified
                      ? 'Chuỗi hôm nay đã được xác nhận!'
                      : `Học thêm ${Math.max(1, 5 - todayMinutes)} phút để đạt mốc 5 phút.`}
                  </p>
                </div>
                <Link
                  href="/app/progress"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink shadow-2xs transition-colors hover:bg-tint hover:text-accent-text"
                >
                  <Compass aria-hidden="true" className="size-3.5 text-accent-text" />
                  <span>Xem lộ trình</span>
                </Link>
              </div>
            </div>

            {/* 4 Tinted-Icon Metric Tiles */}
            <dl className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:border-l lg:border-line lg:pl-6">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-sky-bg text-sky-fg">
                  <Clock aria-hidden="true" className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <dd className="text-lg font-black leading-tight tracking-tight text-ink tabular-nums">
                    <CountUp value={data.activeMs} format={formatCompactDuration} />
                  </dd>
                  <dt className="truncate text-[11px] font-semibold text-ink-2">Thời gian học</dt>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-peach-bg text-peach-fg">
                  <Zap aria-hidden="true" className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <dd className="text-lg font-black leading-tight tracking-tight text-ink tabular-nums">
                    <CountUp value={data.xp} format={(v) => `${Math.round(v)} XP`} />
                  </dd>
                  <dt className="truncate text-[11px] font-semibold text-ink-2">XP {periodLabel.toLowerCase()}</dt>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-violet-bg text-violet-fg">
                  <CalendarDays aria-hidden="true" className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <dd className="text-lg font-black leading-tight tracking-tight text-ink tabular-nums">
                    <CountUp value={data.learningDays} format={(v) => `${Math.round(v)} ngày`} />
                  </dd>
                  <dt className="truncate text-[11px] font-semibold text-ink-2">Ngày thực học</dt>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-tint text-accent-text">
                  <Flame aria-hidden="true" className="size-4.5 fill-current" />
                </span>
                <div className="min-w-0 flex-1">
                  <dd className="text-lg font-black leading-tight tracking-tight text-ink tabular-nums">
                    Lv.{level?.level ?? 1}
                  </dd>
                  <dt className="truncate text-[11px] font-semibold text-ink-2">
                    Cấp độ · {Math.round(levelRatio * 100)}%
                  </dt>
                </div>
              </div>
            </dl>
          </div>

          {/* Row 2: 2-Column Mission Cards (NHIỆM VỤ HÔM NAY & NHIỆM VỤ TUẦN NÀY) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Today Missions */}
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas-2/60 px-4 py-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-2">
                  Nhiệm vụ hôm nay
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                    todayMissionsDone === 2 ? 'bg-ok-bg text-ok-text' : 'bg-tint text-accent-text'
                  }`}
                >
                  {todayMissionsDone}/2 xong
                </span>
              </div>
              <ul className="divide-y divide-line">
                <MissionItem
                  title="Thói quen 5 phút mỗi ngày"
                  progressLabel={`${Math.min(todayMinutes, 5)}/5 phút`}
                  ratio={todayMinutes / 5}
                  done={todayHabitDone}
                />
                {dayGoalMission && <MissionItem {...dayGoalMission} />}
              </ul>
            </div>

            {/* Weekly Missions */}
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas-2/60 px-4 py-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-2">
                  Nhiệm vụ tuần này
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                    weekMissionsDone === 2 ? 'bg-ok-bg text-ok-text' : 'bg-tint text-accent-text'
                  }`}
                >
                  {weekMissionsDone}/2 xong
                </span>
              </div>
              <ul className="divide-y divide-line">
                {weekGoalMission && <MissionItem {...weekGoalMission} />}
                <MissionItem
                  title={`Tiến tới cấp Lv.${(level?.level ?? 1) + 1}`}
                  progressLabel={
                    levelSpan > 0 ? `${level?.xpIntoLevel ?? 0}/${levelSpan} XP` : `${data.xp} XP`
                  }
                  ratio={levelRatio}
                  done={levelRatio >= 1}
                  sublabel={
                    level && level.xpToNextLevel > 0
                      ? `Còn ${level.xpToNextLevel.toLocaleString('vi-VN')} XP nữa để lên cấp`
                      : undefined
                  }
                />
              </ul>
            </div>
          </div>

          {/* Row 3: Interactive Skill Breakdown Cards (always visible, lively hover & direct links) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_CARDS.map((card) => {
              const activeMs = featureTotalsMap.get(card.key) ?? 0;
              return (
                <Link
                  key={card.key}
                  href={card.href}
                  className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-4 shadow-2xs transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-lift active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${card.tone}`}
                        >
                          <card.Icon aria-hidden="true" className="size-4.5" />
                        </span>
                        <span className="truncate text-sm font-bold text-ink">
                          {card.label}
                        </span>
                      </div>
                    </div>

                    <p className="text-2xl font-black tracking-tight text-ink tabular-nums">
                      {formatDuration(activeMs)}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-xs">
                    <span className="font-medium text-ink-3">{periodLabel}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-extrabold transition-transform group-hover:translate-x-0.5 ${card.ctaColor}`}
                    >
                      {card.ctaLabel}
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

export default DashboardProgressPanel;
