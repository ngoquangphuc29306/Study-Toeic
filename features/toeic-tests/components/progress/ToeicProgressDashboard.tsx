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
    return { bar: 'bg-slate-200', text: 'text-slate-400', badge: 'bg-slate-100 text-slate-500' };
  }
  if (accuracy >= 80) {
    return { bar: 'bg-emerald-500', text: 'text-emerald-700', badge: 'bg-emerald-50 text-emerald-700' };
  }
  if (accuracy >= 60) {
    return { bar: 'bg-amber-400', text: 'text-amber-700', badge: 'bg-amber-50 text-amber-700' };
  }
  return { bar: 'bg-rose-500', text: 'text-rose-700', badge: 'bg-rose-50 text-rose-700' };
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
    <div className="flex min-h-28 items-center gap-4 rounded-2xl border border-pink-100 bg-white p-4 shadow-[0_4px_16px_rgba(236,72,153,0.06)]">
      <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconBg}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-bold text-slate-500">{label}</p>
        <p className="mt-1 truncate text-2xl font-black tracking-tight text-slate-900 tabular-nums">
          {value}
        </p>
        {sublabel && <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-500">{sublabel}</p>}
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
      <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-pink-200 bg-[#FFF9FB] p-6 text-center">
        <TrendingUp className="h-8 w-8 text-pink-300" aria-hidden="true" />
        <p className="mt-2 text-sm font-bold text-slate-700">Chưa có dữ liệu biểu đồ trong khoảng thời gian này</p>
        <p className="mt-1 text-xs text-slate-500">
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
          <span className="inline-flex items-center gap-1.5 font-bold text-pink-700">
            <span className="h-2.5 w-2.5 rounded-full bg-pink-500" />
            {mode === 'exam' ? 'Điểm ước lượng (10–990)' : 'Độ chính xác (%)'}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-500">
            <span className="h-2.5 w-2.5 rounded-sm bg-pink-100 ring-1 ring-pink-200" />
            Số câu đã làm
          </span>
        </div>
        {activePoint && (
          <div className="rounded-lg bg-pink-50 px-2.5 py-1 text-[11px] font-bold text-pink-900 tabular-nums">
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pink-200/80 pb-3">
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
              className="min-h-9 rounded-xl border border-pink-200 bg-white px-3 text-xs font-bold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-extrabold text-orange-700 tabular-nums">
              <Flame className="h-3.5 w-3.5 fill-orange-400 text-orange-500" aria-hidden="true" />
              Chuỗi {analytics.streakDays} ngày
            </span>
          )}
          <div className="inline-flex rounded-xl border border-pink-100 bg-white p-0.5" role="group" aria-label="Khoảng thời gian">
            {timeRanges.map((range) => (
              <button
                key={String(range.value)}
                type="button"
                aria-pressed={days === range.value}
                onClick={() => setDays(range.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  days === range.value
                    ? 'bg-pink-500 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-pink-50'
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs"
          role="status"
        >
          <div className="space-y-0.5">
            {mode === 'practice' ? (
              <>
                <p className="font-extrabold text-amber-900 tabular-nums">
                  Đang luyện tập · Đã trả lời {analytics.inProgress.answeredQuestions}/
                  {analytics.inProgress.totalQuestions} câu
                  {analytics.inProgress.checkedQuestions > 0 && (
                    <>
                      {' '}·{' '}
                      <span className="text-emerald-700">
                        {analytics.inProgress.correctQuestions}/{analytics.inProgress.checkedQuestions} câu đã kiểm tra trả lời đúng
                      </span>
                    </>
                  )}
                </p>
                <p className="text-[11px] font-medium text-amber-800/85">
                  Các câu đã làm trong phiên này chỉ được tính một lần khi bạn nộp bài.
                </p>
              </>
            ) : (
              <>
                <p className="font-extrabold text-amber-900 tabular-nums">
                  Đang thi thử · Đã trả lời {analytics.inProgress.answeredQuestions}/
                  {analytics.inProgress.totalQuestions} câu · Còn {analytics.inProgress.remainingQuestions} câu
                </p>
                <p className="text-[11px] font-medium text-amber-800/85">
                  Điểm số và đáp án đúng/sai sẽ được tổng hợp sau khi bạn nộp bài thi.
                </p>
              </>
            )}
          </div>
          {analytics.inProgress.latestAttemptId && (
            <Link
              href={`/app/tests/attempts/${analytics.inProgress.latestAttemptId}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-amber-700"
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
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-pink-100 bg-white" />
          ))}
        </div>
      ) : mode === 'practice' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            icon={<FileText className="h-6 w-6 text-pink-600" aria-hidden="true" />}
            iconBg="bg-pink-50"
            label="Phiên luyện đã nộp"
            value={analytics?.totalAttempts ?? 0}
            sublabel={`${analytics?.totalAnswered ?? 0} câu đã trả lời`}
          />
          <KpiCard
            icon={<BarChart3 className="h-6 w-6 text-emerald-600" aria-hidden="true" />}
            iconBg="bg-emerald-50"
            label="Tỉ lệ đúng trung bình"
            value={analytics?.accuracyPercent !== null && analytics?.accuracyPercent !== undefined ? `${analytics.accuracyPercent}%` : '—'}
            sublabel={
              (analytics?.checkedAnswered ?? 0) > 0
                ? `${analytics?.totalCorrect ?? 0}/${analytics?.checkedAnswered ?? 0} câu đã kiểm tra đúng`
                : 'Chưa có câu đã kiểm tra'
            }
          />
          <KpiCard
            icon={<RotateCcw className="h-6 w-6 text-rose-600" aria-hidden="true" />}
            iconBg="bg-rose-50"
            label="Tổng câu sai"
            value={analytics?.totalWrong ?? 0}
            sublabel="Có thể ôn lại ngay ở từng đề"
          />
          {analytics?.hasMeasuredDuration && analytics.totalDurationMinutes !== null ? (
            <KpiCard
              icon={<Clock3 className="h-6 w-6 text-sky-600" aria-hidden="true" />}
              iconBg="bg-sky-50"
              label="Thời gian luyện"
              value={formatStudyMinutes(analytics.totalDurationMinutes)}
              sublabel="Đo thực tế, tự dừng khi thoát"
            />
          ) : (
            <KpiCard
              icon={<Target className="h-6 w-6 text-sky-600" aria-hidden="true" />}
              iconBg="bg-sky-50"
              label="Câu khác nhau đã làm"
              value={(analytics?.parts ?? []).reduce((sum, p) => sum + p.answeredQuestions, 0)}
              sublabel={`${analytics?.distinctTests ?? 0} đề đã luyện`}
            />
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            icon={<ClipboardCheck className="h-6 w-6 text-pink-600" aria-hidden="true" />}
            iconBg="bg-pink-50"
            label="Số bài đã thi"
            value={analytics?.totalAttempts ?? 0}
            sublabel={`${analytics?.totalCorrect ?? 0} đúng · ${analytics?.totalWrong ?? 0} sai · ${analytics?.totalUnanswered ?? 0} bỏ trống`}
          />
          <KpiCard
            icon={<Award className="h-6 w-6 text-amber-600" aria-hidden="true" />}
            iconBg="bg-amber-50"
            label="Điểm cao nhất (ước lượng)"
            value={analytics?.bestEstimatedScore ?? '—'}
            sublabel="Tính theo từng lần nộp bài"
          />
          <KpiCard
            icon={<BarChart3 className="h-6 w-6 text-emerald-600" aria-hidden="true" />}
            iconBg="bg-emerald-50"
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
              icon={<Clock3 className="h-6 w-6 text-sky-600" aria-hidden="true" />}
              iconBg="bg-sky-50"
              label="Thời gian thi thực tế"
              value={formatStudyMinutes(analytics.totalDurationMinutes)}
              sublabel={`${analytics.totalAnswered} câu đã trả lời`}
            />
          ) : (
            <KpiCard
              icon={<FileText className="h-6 w-6 text-sky-600" aria-hidden="true" />}
              iconBg="bg-sky-50"
              label="Tổng câu đã trả lời"
              value={analytics?.totalAnswered ?? 0}
              sublabel={`Trên ${analytics?.distinctTests ?? 0} đề khác nhau`}
            />
          )}
        </div>
      )}

      {/* Daily Trend Chart + Weakest Part Callout */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section className="rounded-3xl border border-pink-100 bg-white p-5 shadow-[0_6px_20px_rgba(236,72,153,0.06)]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Xu hướng tiến bộ theo ngày
              </h2>
              <p className="text-xs text-slate-500">
                Theo dõi độ chính xác và khối lượng câu làm qua từng buổi học
              </p>
            </div>
          </div>
          <DailyTrendChart daily={analytics?.daily ?? []} mode={mode} />
        </section>

        {/* Listening vs Reading + Weakest Part Action Card */}
        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-pink-100 bg-white p-5 shadow-[0_6px_20px_rgba(236,72,153,0.06)]">
          <div className="space-y-4">
            <h2 className="text-sm font-extrabold text-slate-900">Phân tích Kỹ năng</h2>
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
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                      <Icon className="h-3.5 w-3.5 text-pink-500" aria-hidden="true" />
                      {label}
                    </span>
                    <span className={`font-extrabold tabular-nums ${tone.text}`}>
                      {accuracy !== null ? `${accuracy}% (${correct}/${total})` : 'Chưa có dữ liệu'}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-pink-50">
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
            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/60 p-4">
              <div className="flex items-start gap-2.5">
                <Target className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-rose-800">
                    Ưu tiên cải thiện: Part {analytics.weakestPart.part} ({PART_NAMES[analytics.weakestPart.part]})
                  </p>
                  <p className="mt-0.5 text-xs text-rose-700/90">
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
                          className="min-h-8 max-w-[200px] rounded-xl border border-rose-200 bg-white px-2.5 text-xs font-bold text-rose-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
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
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700"
                      >
                        Luyện ngay Part {analytics.weakestPart.part}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-pink-200 bg-pink-50/40 p-3.5 text-xs leading-5 text-pink-900/80">
              Hoàn thành các bài luyện để hệ thống tự động nhận diện Part yếu nhất cần ưu tiên ôn tập.
            </div>
          )}
        </section>
      </div>

      {/* 7-Part Mastery Breakdown */}
      <section className="rounded-3xl border border-pink-100 bg-white p-5 shadow-[0_6px_20px_rgba(236,72,153,0.06)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Tiến độ & độ chính xác theo từng Part (1–7)</h2>
            <p className="text-xs text-slate-500">
              Đếm theo số câu khác nhau đã trả lời · Chỉ đánh dấu hoàn thành khi trả lời đủ 100% câu trong phạm vi
            </p>
          </div>
          {analytics?.source === 'fallback' && (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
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
                className="rounded-2xl border border-pink-100/90 bg-[#FFFCFD] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800">
                    Part {stat.part} · <span className="font-semibold text-slate-500">{PART_NAMES[stat.part]}</span>
                  </span>
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${tone.badge}`}>
                    {stat.accuracyPercent !== null ? `${stat.accuracyPercent}%` : '—'}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] font-bold tabular-nums">
                  {stat.isCompleted ? (
                    <span className="text-emerald-700">
                      ✓ Hoàn thành {stat.answeredQuestions}/{stat.totalQuestions} câu
                    </span>
                  ) : stat.totalQuestions > 0 ? (
                    <span className="text-pink-700">
                      Đã trả lời {stat.answeredQuestions}/{stat.totalQuestions} câu
                    </span>
                  ) : (
                    <span className="text-slate-400">Chưa có dữ liệu</span>
                  )}
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-pink-100/70">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      stat.isCompleted ? 'bg-emerald-500' : 'bg-pink-500'
                    }`}
                    style={{ width: `${coveragePercent}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] font-medium text-slate-500 tabular-nums">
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
        <h2 className="text-sm font-extrabold text-slate-900">Tiến độ theo từng đề thi</h2>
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
                className="flex flex-col justify-between rounded-2xl border border-pink-200/80 bg-white p-4 shadow-[0_5px_16px_rgba(236,72,153,0.06)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">{test.name}</p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {test.setName} · {test.year}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onVisibilityChange(test.id, !(summary?.hiddenFromProgress ?? false))}
                      disabled={busy}
                      aria-label={summary?.hiddenFromProgress ? `Hiện lại tiến độ ${test.name}` : `Ẩn tiến độ ${test.name}`}
                      title={summary?.hiddenFromProgress ? 'Hiện lại tiến độ' : 'Ẩn khỏi thống kê'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-pink-50 hover:text-pink-700 disabled:opacity-40"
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
                      <div className="h-3 w-32 animate-pulse rounded bg-pink-100" />
                      <div className="h-3 w-48 animate-pulse rounded bg-pink-100" />
                    </div>
                  ) : progressError ? (
                    <p className="mt-4 text-xs text-slate-600">Tiến độ tạm thời chưa tải được.</p>
                  ) : summary?.hiddenFromProgress ? (
                    <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs font-medium text-slate-500">
                      Đề này đang được ẩn khỏi thống kê tổng.
                    </p>
                  ) : (
                    <>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-pink-50/80 p-2">
                          <p className="text-[10px] font-bold text-pink-900/75">Đã nộp</p>
                          <p className="mt-0.5 text-base font-black text-pink-700 tabular-nums">
                            {summary?.submittedAttempts ?? 0}
                          </p>
                        </div>
                        <div className="rounded-xl bg-emerald-50/80 p-2">
                          <p className="text-[10px] font-bold text-emerald-900/75">Gần nhất</p>
                          <p className="mt-0.5 text-base font-black text-emerald-700 tabular-nums">
                            {latest ?? '—'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-sky-50/80 p-2">
                          <p className="text-[10px] font-bold text-sky-900/75">Tốt nhất</p>
                          <p className="mt-0.5 text-base font-black text-sky-700 tabular-nums">
                            {best ?? '—'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                          <span>Hoàn thành Part</span>
                          <span className="font-bold text-pink-700 tabular-nums">{completedCount}/7 Part</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-pink-100">
                          <div
                            className="h-full rounded-full bg-pink-500 transition-all"
                            style={{ width: `${Math.round((completedCount / 7) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {!summary?.hiddenFromProgress && summary?.latestAttemptId && summary.submittedAttempts > 0 && (
                  <div className="mt-3 border-t border-slate-100 pt-2.5">
                    <Link
                      href={`/app/tests/attempts/${summary.latestAttemptId}/review`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-pink-200 bg-pink-50/50 py-1.5 text-xs font-bold text-pink-700 transition hover:bg-pink-100"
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
