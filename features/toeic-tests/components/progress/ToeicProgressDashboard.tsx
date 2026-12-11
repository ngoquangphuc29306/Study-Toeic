'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Clock3,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Headphones,
  RotateCcw,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { ToeicTestCatalogItem } from '../../readContracts';
import type { ToeicTestProgressSummary } from '../../historyContracts';
import type { ToeicTestMode, ToeicTestPart } from '../../types';
import {
  getToeicProgressAnalytics,
  type ToeicDailyProgressPoint,
  type ToeicProgressAnalytics,
  type ToeicProgressTimeRange,
} from '../../services/toeicProgressAnalytics';
import { toeicPrototype as ui } from '../../styles/toeicPrototypeTokens';

const PART_NAMES: Record<ToeicTestPart, string> = {
  1: 'Mô tả tranh',
  2: 'Hỏi – Đáp',
  3: 'Hội thoại',
  4: 'Bài nói ngắn',
  5: 'Điền câu',
  6: 'Điền đoạn văn',
  7: 'Đọc hiểu',
};

function formatStudyMinutes(minutes: number): string {
  if (minutes <= 0) return '0 phút';
  if (minutes < 60) return `${minutes} phút`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}g ${m}p` : `${h} giờ`;
}

function formatDayShort(dayIso: string): string {
  const parts = dayIso.split('-');
  if (parts.length !== 3) return dayIso;
  return `${parts[2]}/${parts[1]}`;
}

function accuracyBarTone(accuracy: number | null): { bar: string; text: string; badge: string } {
  if (accuracy === null) {
    return { bar: 'bg-tint-2', text: 'text-ink-3', badge: 'bg-tint text-ink-2' };
  }
  if (accuracy >= 80) {
    return { bar: 'bg-ok-dot', text: 'text-ok-text', badge: 'bg-ok-bg text-ok-text' };
  }
  if (accuracy >= 60) {
    return { bar: 'bg-no-dot', text: 'text-no-text', badge: 'bg-no-bg text-no-text' };
  }
  return { bar: 'bg-rose-fg', text: 'text-rose-fg', badge: 'bg-rose-bg text-rose-fg' };
}

function KpiCard({
  icon,
  iconBg,
  label,
  value,
  sublabel,
}: {
  icon: ReactNode;
  iconBg: string;
  label: string;
  value: string | number;
  sublabel?: string;
}) {
  return (
    <div className="flex min-h-28 items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.06)]">
      <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconBg}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-bold text-ink-2">{label}</p>
        <p className="mt-1 truncate text-2xl font-black tracking-tight text-ink tabular-nums">
          {value}
        </p>
        {sublabel && <p className="mt-0.5 truncate text-[11px] font-semibold text-ink-2">{sublabel}</p>}
      </div>
    </div>
  );
}

function DailyTrendChart({
  daily,
  mode,
}: {
  daily: ReadonlyArray<ToeicDailyProgressPoint>;
  mode: ToeicTestMode;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const recent = daily.slice(-14);

  if (recent.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-canvas-2 p-6 text-center">
        <TrendingUp className="h-8 w-8 text-accent-text" aria-hidden="true" />
        <p className="mt-2 text-sm font-bold text-ink-2">Chưa có dữ liệu biểu đồ trong khoảng thời gian này</p>
        <p className="mt-1 text-xs text-ink-2">
          Hoàn thành ít nhất 1 bài {mode === 'exam' ? 'Thi thử' : 'Luyện tập'} để xem xu hướng tiến bộ từng ngày.
        </p>
      </div>
    );
  }

  const maxY = mode === 'exam' ? 990 : 100;
  const maxAnswered = Math.max(1, ...recent.map((p) => p.answeredQuestions));
  const width = 640;
  const height = 190;
  const padX = 36;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const getValue = (point: ToeicDailyProgressPoint) =>
    mode === 'exam' ? (point.estimatedScore ?? 0) : point.accuracyPercent;

  const coords = recent.map((point, idx) => {
    const x = recent.length === 1 ? padX + plotW / 2 : padX + (idx / (recent.length - 1)) * plotW;
    const y = padTop + plotH - (Math.min(maxY, getValue(point)) / maxY) * plotH;
    return { x, y, point };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : coords[coords.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-bold text-accent-text">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" />
            {mode === 'exam' ? 'Điểm ước lượng (10–990)' : 'Độ chính xác (%)'}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-tint ring-1 ring-accent" />
            Số câu đã làm
          </span>
        </div>
        {activePoint && (
          <div className="rounded-lg bg-tint px-2.5 py-1 text-[11px] font-bold text-ink tabular-nums">
            Ngày {formatDayShort(activePoint.point.day)}: {' '}
            {mode === 'exam' && activePoint.point.estimatedScore !== null
              ? `~${activePoint.point.estimatedScore} điểm`
              : `${activePoint.point.accuracyPercent}% đúng`}{' '}
            · {activePoint.point.answeredQuestions} câu ({activePoint.point.attempts} phiên)
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-48 w-full min-w-[360px]"
          role="img"
          aria-label="Biểu đồ xu hướng tiến bộ theo ngày"
        >
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH - ratio * plotH;
            const label = mode === 'exam' ? Math.round(ratio * 990) : `${Math.round(ratio * 100)}%`;
            return (
              <g key={ratio}>
                <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#FCE7F3" strokeDasharray="4 4" />
                <text x={padX - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#94A3B8" fontWeight="700">
                  {label}
                </text>
              </g>
            );
          })}

          {/* Volume bars */}
          {coords.map(({ x, point }, idx) => {
            const barH = Math.max(4, (point.answeredQuestions / maxAnswered) * (plotH * 0.45));
            const barW = Math.min(24, Math.max(10, plotW / Math.max(recent.length * 1.8, 4)));
            return (
              <rect
                key={`bar-${point.day}`}
                x={x - barW / 2}
                y={padTop + plotH - barH}
                width={barW}
                height={barH}
                rx="4"
                fill={hoveredIdx === idx ? '#F9A8D4' : '#FCE7F3'}
              />
            );
          })}

          {/* Accuracy / Score trend line */}
          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="#EC4899"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
          )}

          {/* Data points & X-axis labels */}
          {coords.map(({ x, y, point }, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={point.day}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 6 : 4}
                  fill="#FFFFFF"
                  stroke="#EC4899"
                  strokeWidth={isHovered ? 3 : 2.5}
                />
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill={isHovered ? '#9D174D' : '#64748B'}
                  fontWeight={isHovered ? '800' : '600'}
                >
                  {formatDayShort(point.day)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function ToeicProgressDashboard({
  tests,
  progressByTest,
  progressLoading,
  progressError,
  visibilityBusy,
  onVisibilityChange,
  onPracticeWeakPart,
}: {
  tests: ReadonlyArray<ToeicTestCatalogItem>;
  progressByTest: ReadonlyMap<string, ToeicTestProgressSummary>;
  progressLoading: boolean;
  progressError: Error | null;
  visibilityBusy: ReadonlySet<string>;
  onVisibilityChange: (testId: string, hidden: boolean) => void;
  onPracticeWeakPart?: (part: ToeicTestPart, testId?: string) => void;
}) {
  const [mode, setMode] = useState<ToeicTestMode>('practice');
  const [days, setDays] = useState<ToeicProgressTimeRange>(30);
  const [selectedTestId, setSelectedTestId] = useState<string>('all');
  const [weakPartTestOverride, setWeakPartTestOverride] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<ToeicProgressAnalytics | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);

  const effectiveSelectedTestId = useMemo(() => {
    if (selectedTestId === 'all') return 'all';
    return tests.some((t) => t.id === selectedTestId) ? selectedTestId : 'all';
  }, [selectedTestId, tests]);

  const scopedTestIds = useMemo(
    () =>
      effectiveSelectedTestId === 'all'
        ? tests.map((t) => t.id)
        : [effectiveSelectedTestId],
    [effectiveSelectedTestId, tests],
  );
  const scopedTestIdsKey = scopedTestIds.join(',');

  const hiddenTestIds = useMemo(() => {
    const hidden = new Set<string>();
    for (const [testId, summary] of progressByTest.entries()) {
      if (summary.hiddenFromProgress) hidden.add(testId);
    }
    return hidden;
  }, [progressByTest]);

  useEffect(() => {
    let active = true;
    const ids = scopedTestIdsKey ? scopedTestIdsKey.split(',') : [];
    queueMicrotask(() => {
      if (!active) return;
      setLoadingAnalytics(true);
      void getToeicProgressAnalytics(mode, days, hiddenTestIds, ids)
        .then((result) => {
          if (active) setAnalytics(result);
        })
        .finally(() => {
          if (active) setLoadingAnalytics(false);
        });
    });
    return () => {
      active = false;
    };
  }, [mode, days, hiddenTestIds, scopedTestIdsKey]);

  const weakestPartNumber = analytics?.weakestPart?.part ?? null;
  const recommendedWeakTestId = useMemo(() => {
    if (tests.length === 0) return undefined;
    if (effectiveSelectedTestId !== 'all') return effectiveSelectedTestId;
    if (weakestPartNumber !== null) {
      const unfinished = tests.find((t) => {
        const summary = progressByTest.get(t.id);
        return !summary?.completedParts.includes(weakestPartNumber);
      });
      if (unfinished) return unfinished.id;
    }
    return tests[0]?.id;
  }, [effectiveSelectedTestId, progressByTest, tests, weakestPartNumber]);

  const selectedWeakTestId = useMemo(() => {
    if (weakPartTestOverride && tests.some((t) => t.id === weakPartTestOverride)) {
      return weakPartTestOverride;
    }
    return recommendedWeakTestId;
  }, [recommendedWeakTestId, tests, weakPartTestOverride]);

  const visibleTests = useMemo(
    () =>
      effectiveSelectedTestId === 'all'
        ? tests
        : tests.filter((t) => t.id === effectiveSelectedTestId),
    [effectiveSelectedTestId, tests],
  );

  const timeRanges: ReadonlyArray<{ value: ToeicProgressTimeRange; label: string }> = [
    { value: 7, label: '7 ngày' },
    { value: 30, label: '30 ngày' },
    { value: null, label: 'Tất cả' },
  ];

  return (
    <section className="space-y-5" aria-label="Tiến độ luyện đề">
      {/* Mode + Time Range + Streak Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 pb-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Chế độ xem tiến độ">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'practice'}
            onClick={() => setMode('practice')}
            className={`rounded-full px-4 py-2 text-xs font-extrabold transition-colors ${
              mode === 'practice' ? ui.activeTab : ui.inactiveTab
            }`}
          >
            ◎ Tiến độ Luyện tập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'exam'}
            onClick={() => setMode('exam')}
            className={`rounded-full px-4 py-2 text-xs font-extrabold transition-colors ${
              mode === 'exam' ? ui.activeTab : ui.inactiveTab
            }`}
          >
            ♕ Tiến độ Luyện thi
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tests.length > 1 && (
            <select
              aria-label="Lọc tiến độ theo đề"
              value={effectiveSelectedTestId}
              onChange={(event) => setSelectedTestId(event.target.value)}
              className="min-h-9 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <option value="all">Cả bộ đề ({tests.length} đề)</option>
              {tests.map((test) => (
                <option key={test.id} value={test.id}>
                  {test.name}
                </option>
              ))}
            </select>
          )}
          {analytics && analytics.streakDays > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-no-text/30 bg-no-bg px-3 py-1.5 text-xs font-extrabold text-no-text tabular-nums">
              <Flame className="h-3.5 w-3.5 fill-no-text text-no-text" aria-hidden="true" />
              Chuỗi {analytics.streakDays} ngày
            </span>
          )}
          <div className="inline-flex rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="Khoảng thời gian">
            {timeRanges.map((range) => (
              <button
                key={String(range.value)}
                type="button"
                aria-pressed={days === range.value}
                onClick={() => setDays(range.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  days === range.value
                    ? 'bg-accent text-on-accent shadow-xs'
                    : 'text-ink-2 hover:bg-tint'
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active In-Progress Banner (Mode-aware) */}
      {!loadingAnalytics && analytics?.inProgress && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-no-text/30 bg-no-bg/80 px-4 py-3 text-xs"
          role="status"
        >
          <div className="space-y-0.5">
            {mode === 'practice' ? (
              <>
                <p className="font-extrabold text-no-text tabular-nums">
                  Đang luyện tập · Đã trả lời {analytics.inProgress.answeredQuestions}/
                  {analytics.inProgress.totalQuestions} câu
                  {analytics.inProgress.checkedQuestions > 0 && (
                    <>
                      {' '}·{' '}
                      <span className="text-ok-text">
                        {analytics.inProgress.correctQuestions}/{analytics.inProgress.checkedQuestions} câu đã kiểm tra trả lời đúng
                      </span>
                    </>
                  )}
                </p>
                <p className="text-[11px] font-medium text-no-text/85">
                  Các câu đã làm trong phiên này chỉ được tính một lần khi bạn nộp bài.
                </p>
              </>
            ) : (
              <>
                <p className="font-extrabold text-no-text tabular-nums">
                  Đang thi thử · Đã trả lời {analytics.inProgress.answeredQuestions}/
                  {analytics.inProgress.totalQuestions} câu · Còn {analytics.inProgress.remainingQuestions} câu
                </p>
                <p className="text-[11px] font-medium text-no-text/85">
                  Điểm số và đáp án đúng/sai sẽ được tổng hợp sau khi bạn nộp bài thi.
                </p>
              </>
            )}
          </div>
          {analytics.inProgress.latestAttemptId && (
            <Link
              href={`/app/tests/attempts/${analytics.inProgress.latestAttemptId}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-no-text px-3.5 text-xs font-extrabold text-on-accent shadow-xs transition hover:bg-no-text/90"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {mode === 'exam' ? 'Tiếp tục thi' : 'Tiếp tục làm bài'}
            </Link>
          )}
        </div>
      )}

      {/* 4 Real KPI Cards */}
      {loadingAnalytics ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Đang tải thống kê">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      ) : mode === 'practice' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            icon={<FileText className="h-6 w-6 text-accent-text" aria-hidden="true" />}
            iconBg="bg-tint"
            label="Phiên luyện đã nộp"
            value={analytics?.totalAttempts ?? 0}
            sublabel={`${analytics?.totalAnswered ?? 0} câu đã trả lời`}
          />
          <KpiCard
            icon={<BarChart3 className="h-6 w-6 text-ok-text" aria-hidden="true" />}
            iconBg="bg-ok-bg"
            label="Tỉ lệ đúng trung bình"
            value={analytics?.accuracyPercent !== null && analytics?.accuracyPercent !== undefined ? `${analytics.accuracyPercent}%` : '—'}
            sublabel={
              (analytics?.checkedAnswered ?? 0) > 0
                ? `${analytics?.totalCorrect ?? 0}/${analytics?.checkedAnswered ?? 0} câu đã kiểm tra đúng`
                : 'Chưa có câu đã kiểm tra'
            }
          />
          <KpiCard
            icon={<RotateCcw className="h-6 w-6 text-rose-fg" aria-hidden="true" />}
            iconBg="bg-rose-bg"
            label="Tổng câu sai"
            value={analytics?.totalWrong ?? 0}
            sublabel="Có thể ôn lại ngay ở từng đề"
          />
          {analytics?.hasMeasuredDuration && analytics.totalDurationMinutes !== null ? (
            <KpiCard
              icon={<Clock3 className="h-6 w-6 text-sky-fg" aria-hidden="true" />}
              iconBg="bg-sky-bg"
              label="Thời gian luyện"
              value={formatStudyMinutes(analytics.totalDurationMinutes)}
              sublabel="Đo thực tế, tự dừng khi thoát"
            />
          ) : (
            <KpiCard
              icon={<Target className="h-6 w-6 text-sky-fg" aria-hidden="true" />}
              iconBg="bg-sky-bg"
              label="Câu khác nhau đã làm"
              value={(analytics?.parts ?? []).reduce((sum, p) => sum + p.answeredQuestions, 0)}
              sublabel={`${analytics?.distinctTests ?? 0} đề đã luyện`}
            />
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            icon={<ClipboardCheck className="h-6 w-6 text-accent-text" aria-hidden="true" />}
            iconBg="bg-tint"
            label="Số bài đã thi"
            value={analytics?.totalAttempts ?? 0}
            sublabel={`${analytics?.totalCorrect ?? 0} đúng · ${analytics?.totalWrong ?? 0} sai · ${analytics?.totalUnanswered ?? 0} bỏ trống`}
          />
          <KpiCard
            icon={<Award className="h-6 w-6 text-no-text" aria-hidden="true" />}
            iconBg="bg-no-bg"
            label="Điểm cao nhất (ước lượng)"
            value={analytics?.bestEstimatedScore ?? '—'}
            sublabel="Tính theo từng lần nộp bài"
          />
          <KpiCard
            icon={<BarChart3 className="h-6 w-6 text-ok-text" aria-hidden="true" />}
            iconBg="bg-ok-bg"
            label="Điểm trung bình"
            value={analytics?.avgEstimatedScore ?? '—'}
            sublabel={
              analytics?.accuracyPercent !== null && analytics?.accuracyPercent !== undefined
                ? `Độ chính xác TB ${analytics.accuracyPercent}%`
                : 'Chưa có bài thi đã nộp'
            }
          />
          {analytics?.hasMeasuredDuration && analytics.totalDurationMinutes !== null ? (
            <KpiCard
              icon={<Clock3 className="h-6 w-6 text-sky-fg" aria-hidden="true" />}
              iconBg="bg-sky-bg"
              label="Thời gian thi thực tế"
              value={formatStudyMinutes(analytics.totalDurationMinutes)}
              sublabel={`${analytics.totalAnswered} câu đã trả lời`}
            />
          ) : (
            <KpiCard
              icon={<FileText className="h-6 w-6 text-sky-fg" aria-hidden="true" />}
              iconBg="bg-sky-bg"
              label="Tổng câu đã trả lời"
              value={analytics?.totalAnswered ?? 0}
              sublabel={`Trên ${analytics?.distinctTests ?? 0} đề khác nhau`}
            />
          )}
        </div>
      )}

      {/* Daily Trend Chart + Weakest Part Callout */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section className="rounded-3xl border border-line bg-surface p-5 shadow-[0_6px_20px_rgba(236,72,153,0.06)]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-ink">
                Xu hướng tiến bộ theo ngày
              </h2>
              <p className="text-xs text-ink-2">
                Theo dõi độ chính xác và khối lượng câu làm qua từng buổi học
              </p>
            </div>
          </div>
          <DailyTrendChart daily={analytics?.daily ?? []} mode={mode} />
        </section>

        {/* Listening vs Reading + Weakest Part Action Card */}
        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-5 shadow-[0_6px_20px_rgba(236,72,153,0.06)]">
          <div className="space-y-4">
            <h2 className="text-sm font-extrabold text-ink">Phân tích Kỹ năng</h2>
            {[
              {
                label: 'Listening (Part 1–4)',
                Icon: Headphones,
                correct: analytics?.listeningCorrect ?? 0,
                total: analytics?.listeningTotal ?? 0,
                accuracy: analytics?.listeningAccuracy ?? null,
              },
              {
                label: 'Reading (Part 5–7)',
                Icon: BookOpen,
                correct: analytics?.readingCorrect ?? 0,
                total: analytics?.readingTotal ?? 0,
                accuracy: analytics?.readingAccuracy ?? null,
              },
            ].map(({ label, Icon, correct, total, accuracy }) => {
              const tone = accuracyBarTone(accuracy);
              return (
                <div key={label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-ink-2">
                      <Icon className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                      {label}
                    </span>
                    <span className={`font-extrabold tabular-nums ${tone.text}`}>
                      {accuracy !== null ? `${accuracy}% (${correct}/${total})` : 'Chưa có dữ liệu'}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-tint">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
                      style={{ width: `${accuracy ?? 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {analytics?.weakestPart ? (
            <div className="rounded-2xl border border-rose-fg/80 bg-rose-bg/60 p-4">
              <div className="flex items-start gap-2.5">
                <Target className="mt-0.5 h-4 w-4 shrink-0 text-rose-fg" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-rose-fg">
                    Ưu tiên cải thiện: Part {analytics.weakestPart.part} ({PART_NAMES[analytics.weakestPart.part]})
                  </p>
                  <p className="mt-0.5 text-xs text-rose-fg/90">
                    Tỉ lệ đúng hiện tại {analytics.weakestPart.accuracyPercent}% ({analytics.weakestPart.correctQuestions}/
                    {analytics.weakestPart.answeredQuestions} câu).
                  </p>
                  {onPracticeWeakPart && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {tests.length > 1 && (
                        <select
                          aria-label={`Chọn đề để luyện Part ${analytics.weakestPart.part}`}
                          value={selectedWeakTestId ?? ''}
                          onChange={(event) => setWeakPartTestOverride(event.target.value)}
                          className="min-h-8 max-w-[200px] rounded-xl border border-rose-fg/30 bg-surface px-2.5 text-xs font-bold text-rose-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-fg"
                        >
                          {tests.map((test) => {
                            const donePart = progressByTest
                              .get(test.id)
                              ?.completedParts.includes(analytics.weakestPart!.part);
                            return (
                              <option key={test.id} value={test.id}>
                                {test.name} {donePart ? '(Đã làm)' : '(Gợi ý)'}
                              </option>
                            );
                          })}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onPracticeWeakPart(analytics.weakestPart!.part, selectedWeakTestId)
                        }
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-xl bg-rose-fg px-3 text-xs font-bold text-on-accent shadow-xs transition hover:bg-rose-fg/90"
                      >
                        Luyện ngay Part {analytics.weakestPart.part}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-tint/40 p-3.5 text-xs leading-5 text-ink/80">
              Hoàn thành các bài luyện để hệ thống tự động nhận diện Part yếu nhất cần ưu tiên ôn tập.
            </div>
          )}
        </section>
      </div>

      {/* 7-Part Mastery Breakdown */}
      <section className="rounded-3xl border border-line bg-surface p-5 shadow-[0_6px_20px_rgba(236,72,153,0.06)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-ink">Tiến độ & độ chính xác theo từng Part (1–7)</h2>
            <p className="text-xs text-ink-2">
              Đếm theo số câu khác nhau đã trả lời · Chỉ đánh dấu hoàn thành khi trả lời đủ 100% câu trong phạm vi
            </p>
          </div>
          {analytics?.source === 'fallback' && (
            <span className="rounded-full bg-no-bg px-2.5 py-1 text-[11px] font-bold text-no-text ring-1 ring-no-text/30">
              Thống kê Part từ các phiên luyện theo từng Part
            </span>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(analytics?.parts ?? []).map((stat) => {
            const tone = accuracyBarTone(stat.accuracyPercent);
            const coveragePercent =
              stat.totalQuestions > 0
                ? Math.min(100, Math.round((stat.answeredQuestions / stat.totalQuestions) * 100))
                : 0;
            return (
              <div
                key={stat.part}
                className="rounded-2xl border border-line/90 bg-canvas-2 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-ink">
                    Part {stat.part} · <span className="font-semibold text-ink-2">{PART_NAMES[stat.part]}</span>
                  </span>
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${tone.badge}`}>
                    {stat.accuracyPercent !== null ? `${stat.accuracyPercent}%` : '—'}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] font-bold tabular-nums">
                  {stat.isCompleted ? (
                    <span className="text-ok-text">
                      ✓ Hoàn thành {stat.answeredQuestions}/{stat.totalQuestions} câu
                    </span>
                  ) : stat.totalQuestions > 0 ? (
                    <span className="text-accent-text">
                      Đã trả lời {stat.answeredQuestions}/{stat.totalQuestions} câu
                    </span>
                  ) : (
                    <span className="text-ink-3">Chưa có dữ liệu</span>
                  )}
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-tint/70">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      stat.isCompleted ? 'bg-ok-dot' : 'bg-accent'
                    }`}
                    style={{ width: `${coveragePercent}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] font-medium text-ink-2 tabular-nums">
                  {stat.checkedQuestions > 0 ? (
                    <>
                      Đúng {stat.correctQuestions}/{stat.checkedQuestions} câu
                      {stat.practiceReps > stat.answeredQuestions && (
                        <> · {stat.practiceReps} lượt luyện</>
                      )}
                    </>
                  ) : stat.answeredQuestions > 0 ? (
                    'Chưa kiểm tra đáp án'
                  ) : (
                    'Chưa làm câu nào'
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Per-Test Progress Cards */}
      <div className="space-y-3">
        <h2 className="text-sm font-extrabold text-ink">Tiến độ theo từng đề thi</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleTests.map((test) => {
            const summary = progressByTest.get(test.id);
            const busy = visibilityBusy.has(test.id);
            const bestCorrect =
              mode === 'exam' ? summary?.bestExamCorrectQuestions : summary?.bestPracticeCorrectQuestions;
            const bestTotal =
              mode === 'exam' ? summary?.bestExamTotalQuestions : summary?.bestPracticeTotalQuestions;
            const latest =
              summary?.latestCorrectQuestions !== null &&
              summary?.latestCorrectQuestions !== undefined &&
              summary.latestTotalQuestions !== null &&
              summary?.latestTotalQuestions !== undefined
                ? `${summary.latestCorrectQuestions}/${summary.latestTotalQuestions}`
                : null;
            const best =
              bestCorrect !== null && bestCorrect !== undefined && bestTotal !== null && bestTotal !== undefined
                ? `${bestCorrect}/${bestTotal}`
                : null;
            const completedCount = summary?.completedParts.length ?? 0;

            return (
              <article
                key={test.id}
                className="flex flex-col justify-between rounded-2xl border border-line/80 bg-surface p-4 shadow-[0_5px_16px_rgba(236,72,153,0.06)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-ink">{test.name}</p>
                      <p className="mt-0.5 text-[11px] font-medium text-ink-2">
                        {test.setName} · {test.year}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onVisibilityChange(test.id, !(summary?.hiddenFromProgress ?? false))}
                      disabled={busy}
                      aria-label={summary?.hiddenFromProgress ? `Hiện lại tiến độ ${test.name}` : `Ẩn tiến độ ${test.name}`}
                      title={summary?.hiddenFromProgress ? 'Hiện lại tiến độ' : 'Ẩn khỏi thống kê'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 hover:bg-tint hover:text-accent-text disabled:opacity-40"
                    >
                      {summary?.hiddenFromProgress ? (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {progressLoading ? (
                    <div className="mt-4 space-y-2" aria-label="Đang tải tiến độ">
                      <div className="h-3 w-32 animate-pulse rounded bg-tint" />
                      <div className="h-3 w-48 animate-pulse rounded bg-tint" />
                    </div>
                  ) : progressError ? (
                    <p className="mt-4 text-xs text-ink-2">Tiến độ tạm thời chưa tải được.</p>
                  ) : summary?.hiddenFromProgress ? (
                    <p className="mt-4 rounded-xl bg-canvas-2 p-3 text-xs font-medium text-ink-2">
                      Đề này đang được ẩn khỏi thống kê tổng.
                    </p>
                  ) : (
                    <>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-tint/80 p-2">
                          <p className="text-[10px] font-bold text-ink/75">Đã nộp</p>
                          <p className="mt-0.5 text-base font-black text-accent-text tabular-nums">
                            {summary?.submittedAttempts ?? 0}
                          </p>
                        </div>
                        <div className="rounded-xl bg-ok-bg/80 p-2">
                          <p className="text-[10px] font-bold text-ok-text/75">Gần nhất</p>
                          <p className="mt-0.5 text-base font-black text-ok-text tabular-nums">
                            {latest ?? '—'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-sky-bg/80 p-2">
                          <p className="text-[10px] font-bold text-sky-fg/75">Tốt nhất</p>
                          <p className="mt-0.5 text-base font-black text-sky-fg tabular-nums">
                            {best ?? '—'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-ink-2">
                          <span>Hoàn thành Part</span>
                          <span className="font-bold text-accent-text tabular-nums">{completedCount}/7 Part</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-tint">
                          <div
                            className="h-full rounded-full bg-accent transition-all"
                            style={{ width: `${Math.round((completedCount / 7) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {!summary?.hiddenFromProgress && summary?.latestAttemptId && summary.submittedAttempts > 0 && (
                  <div className="mt-3 border-t border-line pt-2.5">
                    <Link
                      href={`/app/tests/attempts/${summary.latestAttemptId}/review`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-tint/50 py-1.5 text-xs font-bold text-accent-text transition hover:bg-tint"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Xem lại lần gần nhất
                    </Link>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
