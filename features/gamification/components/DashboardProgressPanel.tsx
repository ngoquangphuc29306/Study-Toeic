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
  Flame,
  Gamepad2,
  GitCompareArrows,
  GraduationCap,
  Layers,
  RefreshCw,
  Target,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { createPersonalPreviewService, PersonalPreviewAccessError } from '../services/personalPreviewService';
import type { LearningGoal, PersonalProgressData, ProgressPeriod } from '../types';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

const PERIODS: readonly { value: ProgressPeriod; label: string }[] = [
  { value: 'day', label: 'Hôm nay' },
  { value: 'week', label: 'Tuần này' },
  { value: 'month', label: 'Tháng này' },
  { value: 'all', label: 'Tất cả' },
];

const FEATURES: Record<string, { label: string; Icon: LucideIcon; tone: string }> = {
  flashcards: { label: 'Flashcard & Từ vựng', Icon: Layers, tone: 'bg-[#FCE7F3] text-[#BE185D]' },
  synonyms: { label: 'Từ đồng nghĩa', Icon: GitCompareArrows, tone: 'bg-violet-100 text-violet-700' },
  games: { label: 'Game luyện tập', Icon: Gamepad2, tone: 'bg-amber-100 text-amber-700' },
  toeic_practice: { label: 'Luyện đề TOEIC', Icon: GraduationCap, tone: 'bg-sky-100 text-sky-700' },
  toeic_exam: { label: 'Thi thử TOEIC', Icon: Target, tone: 'bg-emerald-100 text-emerald-700' },
};

const RING_RADIUS = 34;

function formatDuration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} giờ ${rest} phút` : `${hours} giờ`;
}

function goalUnit(metric: LearningGoal['metric']): string {
  return metric === 'active_minutes' ? 'phút' : metric === 'new_words' ? 'từ mới' : 'ngày học';
}

function formatAsOf(asOf: string): string | null {
  const parsed = new Date(asOf);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(parsed);
}

/**
 * A number whose text is owned by GSAP. It counts up once when scrolled into view and
 * tweens between values afterwards; reduced motion writes the final value directly.
 */
function CountUp({ value, format = (v: number) => String(Math.round(v)), className }: {
  value: number;
  format?: (value: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const reduced = usePrefersReducedMotion();
  const formatRef = useRef(format);
  useEffect(() => { formatRef.current = format; });

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const write = (v: number) => { node.textContent = formatRef.current(v); };
    if (reduced) { shown.current = value; write(value); return; }
    const state = { v: shown.current ?? 0 };
    let trigger: ScrollTrigger | undefined;
    const run = () => gsap.to(state, {
      v: value, duration: shown.current === null ? 1.1 : 0.6, ease: 'power3.out',
      onUpdate: () => { shown.current = state.v; write(state.v); },
      onComplete: () => { shown.current = value; write(value); },
    });
    if (shown.current === null) {
      write(0);
      trigger = ScrollTrigger.create({ trigger: node, start: 'top 92%', once: true, onEnter: run });
      return () => { trigger?.kill(); gsap.killTweensOf(state); };
    }
    const tween = run();
    return () => { tween.kill(); };
  }, [value, reduced]);

  return <span ref={ref} className={className} />;
}

function GoalRow({ heading, goal, newWordsSupported }: { heading: string; goal: LearningGoal | null; newWordsSupported: boolean }) {
  if (!goal || goal.status === 'cancelled') {
    return (
      <li className="rounded-xl bg-[#FFF8FB] px-4 py-3">
        <p className="text-sm font-semibold text-gray-800">{heading}</p>
        <p className="text-xs text-gray-600">Chưa đặt mục tiêu — hoàn toàn tự nguyện.</p>
      </li>
    );
  }
  const unit = goalUnit(goal.metric);
  const unsupported = goal.metric === 'new_words' && !newWordsSupported;
  const ratio = goal.progress !== null && goal.target > 0 ? Math.min(1, Math.max(0, goal.progress / goal.target)) : 0;
  return (
    <li className="space-y-2 rounded-xl bg-[#FFF8FB] px-4 py-3" data-pp-reveal>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900">{heading}</p>
        <p className="text-xs font-medium text-gray-600 tabular-nums">
          {unsupported ? 'Chưa hỗ trợ xác minh' : goal.pending ? 'Đang xác nhận' : goal.progress !== null
            ? `${goal.progress}/${goal.target} ${unit}` : `Mục tiêu ${goal.target} ${unit}`}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={`${heading}: ${goal.progress ?? 0}/${goal.target} ${unit}`}
        aria-valuenow={Math.min(goal.progress ?? 0, goal.target)}
        aria-valuemin={0}
        aria-valuemax={goal.target}
        className="h-2 overflow-hidden rounded-full bg-[#F8D7E6]"
      >
        <div data-pp-bar={ratio} className="h-full w-full origin-left rounded-full bg-[#DB2777]" style={{ transform: `scaleX(${ratio})` }} />
      </div>
    </li>
  );
}

export function DashboardProgressPanel({ userId }: { userId: string }) {
  const headingId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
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
    service.progress(period, controller.signal)
      .then(next => { if (!controller.signal.aborted) setData(next); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (cause instanceof PersonalPreviewAccessError) setBlocked(true);
        else setError('Chưa thể tải tiến độ học tập lúc này.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [service, period, attempt]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);

  // Sliding period indicator (GSAP, transform + width of an absolutely positioned element).
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const indicator = indicatorRef.current;
    const active = tabs?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!tabs || !indicator || !active) return;
    const target = { x: active.offsetLeft, width: active.offsetWidth };
    const first = !indicator.dataset.ready;
    indicator.dataset.ready = '1';
    if (first || reduced) gsap.set(indicator, { ...target, opacity: 1 });
    else gsap.to(indicator, { ...target, duration: 0.4, ease: 'power3.out' });
  }, [period, reduced, data !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Entrance: scroll-triggered stagger, once. Content is visible by default when motion is reduced.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !data || reduced) return;
    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>('[data-pp-reveal]');
      gsap.set(items, { opacity: 0, y: 18 });
      ScrollTrigger.batch(items, {
        start: 'top 92%',
        once: true,
        onEnter: batch => gsap.to(batch, {
          opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', stagger: 0.07, overwrite: true, clearProps: 'transform',
        }),
      });
    }, root);
    return () => ctx.revert();
  }, [data === null, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  // Progress bars grow from the left whenever their confirmed values change.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !data || reduced) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-pp-bar]').forEach((bar, index) => {
        const to = Number(bar.dataset.ppBar);
        gsap.fromTo(bar, { scaleX: 0 }, { scaleX: to, duration: 0.8, delay: 0.15 + index * 0.06, ease: 'expo.out' });
      });
    }, root);
    return () => ctx.revert();
  }, [data, reduced]);

  // Habit ring (GSAP DrawSVG).
  const habitPct = data ? Math.min(100, Math.round((Math.max(0, data.todayActiveMs) / 300_000) * 100)) : 0;
  useLayoutEffect(() => {
    const ring = ringRef.current;
    if (!ring) return;
    if (reduced) { gsap.set(ring, { drawSVG: `0% ${habitPct}%` }); return; }
    const tween = gsap.fromTo(ring, { drawSVG: '0% 0%' }, { drawSVG: `0% ${habitPct}%`, duration: 1.1, ease: 'expo.out', delay: 0.2 });
    return () => { tween.kill(); };
  }, [habitPct, reduced, data === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (blocked) return null;

  const features = data
    ? [...data.featureTotals].filter(item => item.key in FEATURES).sort((a, b) => b.activeMs - a.activeMs)
    : [];
  const asOfLabel = data ? formatAsOf(data.asOf) : null;
  const todayMinutes = data ? Math.floor(Math.max(0, data.todayActiveMs) / 60_000) : 0;
  const level = data?.levelProgress;
  const levelSpan = level ? level.xpIntoLevel + level.xpToNextLevel : 0;
  const levelRatio = level && levelSpan > 0 ? Math.min(1, Math.max(0, level.xpIntoLevel / levelSpan)) : 0;

  return (
    <section
      ref={rootRef}
      aria-labelledby={headingId}
      aria-busy={loading}
      className="rounded-3xl border border-[#F3C6DB] bg-white p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-0.5">
          <h2 id={headingId} className="text-xl font-black tracking-tight text-[#2D1B24]">Tiến độ học tập</h2>
          <p className="text-xs text-gray-600 tabular-nums">
            Số liệu đã xác nhận{asOfLabel ? ` · Cập nhật ${asOfLabel}` : ''}
            {data ? ` · ${data.startsOn.slice(8)}/${data.startsOn.slice(5, 7)} – ${data.endsOn.slice(8)}/${data.endsOn.slice(5, 7)}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div ref={tabsRef} role="group" aria-label="Chọn kỳ thống kê" className="relative inline-flex gap-1 rounded-2xl bg-[#FCE7F3]/60 p-1">
            <span ref={indicatorRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-1 bottom-1 w-0 rounded-xl bg-[#DB2777] opacity-0" />
            {PERIODS.map(option => {
              const selected = period === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPeriod(option.value)}
                  className={`toeic-pressable relative z-10 min-h-[40px] whitespace-nowrap rounded-xl px-3 text-xs sm:text-sm font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-1 cursor-pointer ${
                    selected ? 'text-white' : 'text-gray-700 hover:text-[#9D174D]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <Link
            href="/app/progress"
            className="toeic-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#F3C6DB] bg-white px-3.5 text-xs sm:text-sm font-bold text-[#9D174D] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-1"
          >
            <span>Xem chi tiết</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {error && !data && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <span>{error}</span>
          <button type="button" onClick={retry} className="toeic-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 text-xs font-bold hover:bg-rose-100 cursor-pointer">
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      )}

      {!data && !error && (
        <div aria-hidden="true" className="h-28 rounded-2xl bg-[#FFF1F2] motion-safe:animate-pulse" />
      )}

      {data && (
        <>
          {error && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-900">
              <span>{error}</span>
              <button type="button" onClick={retry} className="min-h-[36px] rounded-lg border border-rose-300 bg-white px-3 text-xs font-bold cursor-pointer">Thử lại</button>
            </div>
          )}

          {/* Summary: habit ring + four confirmed metrics */}
          <div data-pp-reveal className={`grid grid-cols-1 gap-5 rounded-2xl bg-[#FFF8FB] p-4 sm:p-5 lg:grid-cols-[auto_1fr] lg:items-center transition-opacity duration-200 ${loading ? 'opacity-70' : ''}`}>
            <div className="flex items-center gap-4">
              <div className="relative h-[88px] w-[88px] shrink-0">
                <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="44" cy="44" r={RING_RADIUS} fill="none" stroke="#F8D7E6" strokeWidth="9" />
                  <circle ref={ringRef} cx="44" cy="44" r={RING_RADIUS} fill="none" stroke="#DB2777" strokeWidth="9" strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center" role="img" aria-label={`Thói quen hôm nay: ${Math.min(todayMinutes, 5)}/5 phút`}>
                  <span className="text-lg font-black leading-none text-[#2D1B24] tabular-nums">{Math.min(todayMinutes, 5)}/5</span>
                  <span className="text-[10px] font-semibold text-gray-600">phút</span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#2D1B24]">Thói quen hôm nay</p>
                <p className="max-w-[16rem] text-xs leading-relaxed text-gray-600">
                  {data.todayQualified ? 'Bạn đã chạm ngưỡng 5 phút — chuỗi hôm nay được giữ.' : 'Học đủ 5 phút để giữ chuỗi và tính vào tuần.'}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 lg:border-l lg:border-[#F8D7E6] lg:pl-6">
              <div className="space-y-1">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-gray-600"><Clock aria-hidden="true" className="h-3.5 w-3.5 text-[#BE185D]" />Thời gian học</dt>
                <dd className="text-xl font-black tracking-tight text-[#2D1B24] tabular-nums"><CountUp value={data.activeMs} format={formatDuration} /></dd>
              </div>
              <div className="space-y-1">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-gray-600"><TrendingUp aria-hidden="true" className="h-3.5 w-3.5 text-[#BE185D]" />XP trong kỳ</dt>
                <dd className="text-xl font-black tracking-tight text-[#2D1B24] tabular-nums"><CountUp value={data.xp} format={v => `${Math.round(v)} XP`} /></dd>
              </div>
              <div className="space-y-1">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-gray-600"><CalendarDays aria-hidden="true" className="h-3.5 w-3.5 text-[#BE185D]" />Ngày thực học</dt>
                <dd className="text-xl font-black tracking-tight text-[#2D1B24] tabular-nums"><CountUp value={data.learningDays} format={v => `${Math.round(v)} ngày`} /></dd>
              </div>
              <div className="space-y-1.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-gray-600"><Flame aria-hidden="true" className="h-3.5 w-3.5 text-[#BE185D]" />Cấp độ</dt>
                <dd className="space-y-1.5">
                  <p className="text-xl font-black tracking-tight text-[#2D1B24] tabular-nums">Lv.{level?.level}</p>
                  <div
                    role="progressbar"
                    aria-label="Tiến độ cấp độ"
                    aria-valuenow={level?.xpIntoLevel ?? 0}
                    aria-valuemin={0}
                    aria-valuemax={levelSpan}
                    aria-valuetext={`${level?.xpIntoLevel}/${levelSpan} XP`}
                    className="h-1.5 overflow-hidden rounded-full bg-[#F8D7E6]"
                  >
                    <div data-pp-bar={levelRatio} className="h-full w-full origin-left rounded-full bg-[#DB2777]" style={{ transform: `scaleX(${levelRatio})` }} />
                  </div>
                </dd>
              </div>
            </dl>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#2D1B24]"><Target aria-hidden="true" className="h-4 w-4 text-[#BE185D]" />Mục tiêu</h3>
              <ul className="space-y-2.5">
                <GoalRow heading="Mục tiêu ngày" goal={data.dayGoal} newWordsSupported={data.newWordsSupported} />
                <GoalRow heading="Mục tiêu tuần này" goal={data.weekGoal} newWordsSupported={data.newWordsSupported} />
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#2D1B24]">Thời gian theo hoạt động</h3>
              {features.length === 0 || features.every(item => item.activeMs <= 0) ? (
                <p data-pp-reveal className="rounded-xl bg-[#FFF8FB] px-4 py-3 text-xs text-gray-600">Chưa có thời gian học chủ động nào được xác nhận trong kỳ này.</p>
              ) : (
                <ul className="grid grid-cols-2 gap-2.5">
                  {features.map(item => {
                    const meta = FEATURES[item.key];
                    return (
                      <li key={item.key} data-pp-reveal className="flex items-center gap-3 rounded-xl border border-[#F8D7E6] bg-white px-3 py-2.5">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}>
                          <meta.Icon aria-hidden="true" className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-gray-700">{meta.label}</span>
                          <span className="block text-sm font-black text-[#2D1B24] tabular-nums">{formatDuration(item.activeMs)}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export default DashboardProgressPanel;
