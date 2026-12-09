'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  History,
  Info,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type {
  BadgeCollectionData,
  BadgeGroupCode,
  GoalChange,
  LearningHistoryPage,
  LearningReminder,
  PersonalProgressData,
  ProgressPeriod,
  ProgressSection,
  SessionResult as SessionResultData,
} from '../types';
import { BadgeCollection } from './BadgeCollection';
import { GoalSettings } from './GoalSettings';
import { PersonalProgress } from './PersonalProgress';
import { ProfileAppearance } from './ProfileAppearance';
import { SessionResult } from './SessionResult';

export interface PersonalWorkspaceProps {
  section: ProgressSection;
  onSectionChange: (section: ProgressSection) => void;
  progress: PersonalProgressData | null;
  settingsProgress?: PersonalProgressData | null;
  badges: BadgeCollectionData | null;
  history: LearningHistoryPage | null;
  activity: SessionResultData | null;
  hasActivity: boolean;
  loading: boolean;
  accessExpired: boolean;
  errors: {
    progress: string | null;
    badges: string | null;
    history: string | null;
    activity: string | null;
  };
  onRetry: () => void;
  onPeriodChange: (period: ProgressPeriod) => void;
  onPause: (paused: boolean, expectedVersion: number) => Promise<void>;
  onContinueLearning: () => void;
  onSaveGoal: (change: GoalChange) => Promise<void>;
  onSaveReminder: (reminder: LearningReminder) => Promise<void>;
  onSaveBadges: (ids: string[]) => Promise<void>;
  onSaveAppearance: (patch: {
    avatarFrame: number | null;
    titleLevel: number | null;
    celebrationEnabled: boolean;
  }) => Promise<void>;
  onLoadMoreHistory: () => Promise<void>;
  onPrivacy?: () => void;
  onCommunity?: () => void;
}

interface WorkspaceTabItem {
  readonly id: ProgressSection;
  readonly label: string;
  readonly icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const BASE_TABS: readonly WorkspaceTabItem[] = [
  { id: 'overview', label: 'Tổng quan', icon: BarChart3 },
  { id: 'goals', label: 'Mục tiêu', icon: Target },
  { id: 'badges', label: 'Huy hiệu và hồ sơ', icon: Award },
  { id: 'history', label: 'Lịch sử', icon: History },
];

const ACTIVITY_TAB: WorkspaceTabItem = {
  id: 'activity',
  label: 'Kết quả hoạt động',
  icon: Sparkles,
};

const HISTORY_GROUP_META: Record<BadgeGroupCode, { name: string; unit: string; isFounder?: boolean }> = {
  level_journey: { name: 'Hành trình tích lũy', unit: 'Level' },
  streak_rhythm: { name: 'Nhịp học riêng', unit: 'ngày' },
  active_time: { name: 'Thời gian vun đắp', unit: 'giờ' },
  recall: { name: 'Nhớ lại sau khoảng nghỉ', unit: 'mục tiêu' },
  repair: { name: 'Gỡ từng nút thắt', unit: 'mục tiêu' },
  words: { name: 'Từng từ một', unit: 'từ/cụm' },
  synonyms: { name: 'Kết nối nghĩa', unit: 'mục tiêu' },
  games: { name: 'Chơi để luyện', unit: 'đơn vị' },
  toeic: { name: 'Từng câu TOEIC', unit: 'câu hỏi' },
  weekly_goals: { name: 'Giữ lời với mình', unit: 'tuần' },
  founder: { name: 'Người đồng hành đầu tiên', unit: 'tri ân', isFounder: true },
};

function getHistoryGroupMeta(groupCode: string): { name: string; unit: string; isFounder?: boolean } {
  if (Object.prototype.hasOwnProperty.call(HISTORY_GROUP_META, groupCode)) {
    return HISTORY_GROUP_META[groupCode as BadgeGroupCode];
  }
  return { name: 'Thành tích học tập', unit: 'mốc' };
}

function formatExactServerTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour12: false,
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(parsed);
  } catch {
    return iso;
  }
}

function SectionLoadingCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="rounded-[28px] border border-[#FCE7F3] bg-white p-5 sm:p-6 space-y-4 shadow-[0_6px_24px_-6px_rgba(244,114,182,0.10)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-[#FFF7FA] px-3 py-1 text-xs font-semibold text-[#BE185D]">
          <RefreshCw aria-hidden="true" className="w-3.5 h-3.5 motion-safe:animate-spin" />
          <span>{description}</span>
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" aria-hidden="true">
        <div className="h-24 rounded-2xl bg-[#FFF1F2]/70 motion-safe:animate-pulse" />
        <div className="h-24 rounded-2xl bg-[#FFF1F2]/70 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

function SectionErrorCard({
  title,
  message,
  onRetry,
  onContinueLearning,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  onContinueLearning?: () => void;
}) {
  return (
    <div className="rounded-[28px] border border-rose-200 bg-gradient-to-b from-[#FFF5F7] to-white p-5 sm:p-6 space-y-4">
      <div role="alert" className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
          <AlertTriangle aria-hidden="true" className="w-5 h-5" />
        </span>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-rose-950">{title}</h2>
          <p className="text-sm text-rose-900 leading-relaxed">{message}</p>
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
        {onContinueLearning && (
          <button
            type="button"
            onClick={onContinueLearning}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-[#FBCFE8] bg-white px-5 py-2.5 text-sm font-bold text-[#9D174D] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <BookOpen aria-hidden="true" className="w-4 h-4" />
            <span>Tiếp tục học</span>
          </button>
        )}
      </div>
    </div>
  );
}

function InlineErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900"
    >
      <span className="flex items-start gap-2">
        <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
        <span>{message}</span>
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[36px] shrink-0 rounded-xl border border-rose-300 bg-white px-3 py-1 text-xs font-bold text-rose-900 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] cursor-pointer"
      >
        Thử tải lại
      </button>
    </div>
  );
}

function SectionEmptyCard({
  title,
  description,
  onRetry,
  onContinueLearning,
}: {
  title: string;
  description: string;
  onRetry: () => void;
  onContinueLearning?: () => void;
}) {
  return (
    <div className="rounded-[28px] border border-[#FCE7F3] bg-white p-5 sm:p-6 space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        <p className="text-sm text-gray-700 leading-relaxed">{description}</p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {onContinueLearning && (
          <button
            type="button"
            onClick={onContinueLearning}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#BE185D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <BookOpen aria-hidden="true" className="w-4 h-4" />
            <span>Tiếp tục học</span>
          </button>
        )}
        <button
          type="button"
          onClick={onRetry}
          className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-[#FBCFE8] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
        >
          <RefreshCw aria-hidden="true" className="w-4 h-4" />
          <span>Tải lại</span>
        </button>
      </div>
    </div>
  );
}

function AchievementHistoryView({
  history,
  loading,
  error,
  onRetry,
  onContinueLearning,
  onLoadMoreHistory,
}: {
  history: LearningHistoryPage | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onContinueLearning: () => void;
  onLoadMoreHistory: () => Promise<void>;
}) {
  const headingId = useId();
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const handleLoadMore = async () => {
    if (loadingMore || !history?.nextCursor) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      await onLoadMoreHistory();
    } catch (err) {
      setLoadMoreError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Chưa thể tải thêm lịch sử thành tích lúc này. Vui lòng thử lại.',
      );
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading && !history) {
    return (
      <SectionLoadingCard
        title="Lịch sử thành tích cá nhân"
        description="Đang tải dòng thời gian 90 ngày..."
      />
    );
  }

  if (error && !history) {
    return (
      <SectionErrorCard
        title="Chưa thể tải lịch sử thành tích"
        message={error}
        onRetry={onRetry}
        onContinueLearning={onContinueLearning}
      />
    );
  }

  if (!history) {
    return (
      <SectionEmptyCard
        title="Lịch sử thành tích cá nhân"
        description="Chưa có dữ liệu lịch sử để hiển thị. Bạn có thể tải lại trạng thái mới nhất."
        onRetry={onRetry}
        onContinueLearning={onContinueLearning}
      />
    );
  }

  return (
    <section aria-labelledby={headingId} className="space-y-5 text-left">
      <div className="rounded-[24px] border border-[#FBCFE8] bg-gradient-to-r from-[#FFF7FA] via-white to-[#FFF1F2]/70 p-5 space-y-1.5 shadow-[0_4px_20px_-6px_rgba(244,114,182,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id={headingId}
            className="text-lg sm:text-xl font-black tracking-tight text-gray-900 flex items-center gap-2"
          >
            <History aria-hidden="true" className="w-5 h-5 text-[#BE185D]" />
            <span>Lịch sử thành tích cá nhân</span>
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-white px-3 py-1 text-xs font-semibold text-[#9D174D]">
            <Lock aria-hidden="true" className="w-3.5 h-3.5" />
            <span>Riêng tư · 90 ngày gần nhất</span>
          </span>
        </div>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
          Ghi nhận các mốc cấp độ và huy hiệu bạn đã đạt trong 90 ngày gần đây. Danh sách này chỉ hiển thị riêng cho tài khoản của bạn.
        </p>
      </div>

      {error && <InlineErrorBanner message={error} onRetry={onRetry} />}

      {history.items.length === 0 ? (
        <div className="rounded-[24px] border border-[#FCE7F3] bg-white p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#BE185D]">
            <Clock aria-hidden="true" className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold text-gray-900">
              Chưa có mốc thành tích nào trong 90 ngày gần nhất
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Khi bạn đạt cấp độ mới hoặc mở khóa huy hiệu, từng mốc sẽ xuất hiện tại đây theo đúng thời điểm ghi nhận.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={onContinueLearning}
              className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#BE185D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
            >
              <BookOpen aria-hidden="true" className="w-4 h-4" />
              <span>Tiếp tục học</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[24px] border border-[#FCE7F3] bg-white p-5 sm:p-6 space-y-4 shadow-[0_4px_18px_-6px_rgba(244,114,182,0.10)]">
          <ol
            aria-label="Dòng thời gian thành tích 90 ngày"
            className="relative border-s-2 border-[#FCE7F3] ms-4 space-y-5"
          >
            {history.items.map((item) => {
              const isLevel = item.kind === 'level';
              const isExcluded = item.validity === 'excluded';
              const groupMeta = getHistoryGroupMeta(item.groupCode);
              const formattedTime = formatExactServerTimestamp(item.achievedAt);

              const itemTitle = isLevel
                ? `Đạt Cấp độ ${item.milestone}`
                : groupMeta.isFounder
                  ? `Huy hiệu ${groupMeta.name}`
                  : `Huy hiệu ${groupMeta.name} — Mốc ${item.milestone} ${groupMeta.unit}`;

              const itemSubtitle = isLevel
                ? `Mốc cấp độ Lv.${item.milestone}`
                : `Nhóm huy hiệu: ${groupMeta.name}`;

              return (
                <li
                  key={item.id}
                  data-history-item-id={item.id}
                  data-history-validity={item.validity}
                  className="relative ps-6"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -start-[17px] top-1 flex h-8 w-8 items-center justify-center rounded-full border-2 bg-white ${
                      isExcluded
                        ? 'border-amber-300 text-amber-700'
                        : isLevel
                          ? 'border-[#DB2777] text-[#BE185D]'
                          : 'border-[#F472B6] text-[#9D174D]'
                    }`}
                  >
                    {isExcluded ? (
                      <Info aria-hidden="true" className="w-4 h-4" />
                    ) : isLevel ? (
                      <TrendingUp aria-hidden="true" className="w-4 h-4" />
                    ) : (
                      <Award aria-hidden="true" className="w-4 h-4" />
                    )}
                  </span>

                  <div
                    className={`rounded-2xl border p-4 space-y-2 ${
                      isExcluded
                        ? 'border-amber-200/90 bg-amber-50/40'
                        : 'border-[#FCE7F3] bg-[#FFFDFD]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              isLevel
                                ? 'border-[#FBCFE8] bg-[#FFF1F2] text-[#9D174D]'
                                : 'border-[#FCE7F3] bg-white text-gray-700'
                            }`}
                          >
                            {isLevel ? 'Cấp độ' : 'Huy hiệu'}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              isExcluded
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {!isExcluded && (
                              <CheckCircle2 aria-hidden="true" className="w-3 h-3" />
                            )}
                            <span>
                              {isExcluded
                                ? 'Đã hiệu chỉnh · Không còn tính vào thành tích'
                                : 'Đã xác nhận'}
                            </span>
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-gray-900 pt-1">
                          {itemTitle}
                        </h3>
                        <p className="text-xs text-gray-600">{itemSubtitle}</p>
                      </div>

                      <time
                        dateTime={item.achievedAt}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#FCE7F3] bg-white px-2.5 py-1 text-xs font-medium text-gray-700 tabular-nums shrink-0"
                      >
                        <Clock aria-hidden="true" className="w-3.5 h-3.5 text-gray-500" />
                        <span>{formattedTime}</span>
                      </time>
                    </div>

                    {isExcluded && (
                      <p className="text-xs text-amber-900 leading-relaxed pt-1 border-t border-amber-200/70">
                        Mốc này đã được hiệu chỉnh sau khi đối soát lại dữ liệu học tập nên không còn được tính vào thành tích hiện tại.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {loadMoreError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
            >
              <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{loadMoreError}</span>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#FCE7F3]">
            {history.nextCursor ? (
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                aria-busy={loadingMore || undefined}
                className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-[#FBCFE8] bg-[#FFF7FA] px-5 py-2.5 text-sm font-bold text-[#9D174D] hover:bg-[#FFF1F2] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`w-4 h-4 ${loadingMore ? 'motion-safe:animate-spin' : ''}`}
                />
                <span>{loadingMore ? 'Đang tải thêm...' : 'Tải thêm lịch sử'}</span>
              </button>
            ) : (
              <p className="text-xs text-gray-600">
                Đã hiển thị toàn bộ thành tích trong 90 ngày gần nhất.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function PersonalWorkspace({
  section,
  onSectionChange,
  progress,
  settingsProgress,
  badges,
  history,
  activity,
  hasActivity,
  loading,
  accessExpired,
  errors,
  onRetry,
  onPeriodChange,
  onPause,
  onContinueLearning,
  onSaveGoal,
  onSaveReminder,
  onSaveBadges,
  onSaveAppearance,
  onLoadMoreHistory,
  onPrivacy,
  onCommunity,
}: PersonalWorkspaceProps) {
  const workspaceHeadingId = useId();
  const expiredHeadingId = useId();
  const tabIdPrefix = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<ProgressSection, HTMLButtonElement | null>>>({});
  const prevSectionRef = useRef<ProgressSection | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  const visibleTabs = useMemo<readonly WorkspaceTabItem[]>(
    () => (hasActivity ? [...BASE_TABS, ACTIVITY_TAB] : BASE_TABS),
    [hasActivity],
  );

  const activeSection: ProgressSection =
    section === 'activity' && !hasActivity ? 'overview' : section;

  const goalSettingsProgress = settingsProgress ?? progress;

  // Restrained crossfade when switching active panel (never unmounts hidden settings panels)
  useEffect(() => {
    if (accessExpired || !containerRef.current) return;
    if (prevSectionRef.current === null) {
      prevSectionRef.current = activeSection;
      return;
    }
    if (prevSectionRef.current === activeSection) return;
    prevSectionRef.current = activeSection;

    const ctx = gsap.context(() => {
      const activePanel = containerRef.current?.querySelector<HTMLElement>(
        `[data-workspace-panel="${activeSection}"]`,
      );
      if (!activePanel) return;
      if (prefersReducedMotion) {
        gsap.set(activePanel, { clearProps: 'opacity' });
        return;
      }
      gsap.fromTo(
        activePanel,
        { opacity: 0.76 },
        {
          opacity: 1,
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
          clearProps: 'opacity',
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, [accessExpired, activeSection, prefersReducedMotion]);

  // Keep selected tab scrolled into view on narrow viewports
  useEffect(() => {
    if (accessExpired) return;
    const selectedTab = tabRefs.current[activeSection];
    if (selectedTab && typeof selectedTab.scrollIntoView === 'function') {
      selectedTab.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [accessExpired, activeSection]);

  // Access expired: hide ALL previous personal data and show a neutral return-to-app link
  if (accessExpired) {
    return (
      <section
        aria-labelledby={expiredHeadingId}
        data-workspace-state="access-expired"
        className="mx-auto max-w-2xl rounded-[28px] border border-[#FBCFE8] bg-gradient-to-b from-[#FFF7FA] to-white p-6 sm:p-8 text-left space-y-5 shadow-[0_8px_28px_-8px_rgba(237,79,142,0.12)]"
      >
        <div role="status" aria-live="polite" className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] border border-[#FBCFE8] text-[#BE185D]">
            <Lock aria-hidden="true" className="w-5 h-5" />
          </span>
          <div className="space-y-1.5">
            <h1
              id={expiredHeadingId}
              className="text-lg sm:text-xl font-black tracking-tight text-gray-900"
            >
              Không gian học tập cá nhân hiện không khả dụng
            </h1>
            <p className="text-sm text-gray-700 leading-relaxed">
              Phiên truy cập của bạn đã kết thúc hoặc mục này hiện không mở cho tài khoản đang dùng. Bạn có thể quay lại ứng dụng chính để tiếp tục học.
            </p>
          </div>
        </div>

        <div className="pt-1">
          <a
            href="/"
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#BE185D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2"
          >
            <ArrowLeft aria-hidden="true" className="w-4 h-4" />
            <span>Quay về ứng dụng</span>
          </a>
        </div>
      </section>
    );
  }

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    const count = visibleTabs.length;
    let targetIndex: number | null = null;

    if (event.key === 'ArrowRight') {
      targetIndex = (currentIndex + 1) % count;
    } else if (event.key === 'ArrowLeft') {
      targetIndex = (currentIndex - 1 + count) % count;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = count - 1;
    }

    if (targetIndex === null) return;
    event.preventDefault();
    const targetTab = visibleTabs[targetIndex];
    if (!targetTab) return;
    tabRefs.current[targetTab.id]?.focus();
    onSectionChange(targetTab.id);
  };

  const getTabId = (id: ProgressSection) => `${tabIdPrefix}-tab-${id}`;
  const getPanelId = (id: ProgressSection) => `${tabIdPrefix}-panel-${id}`;

  return (
    <div
      ref={containerRef}
      data-workspace-state="active"
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="mx-auto max-w-5xl space-y-5 text-left"
    >
      {/* Workspace Header & Single-Row Accessible Navigation */}
      <header className="relative overflow-hidden rounded-[28px] border border-[#FBCFE8] bg-gradient-to-br from-[#FFF7FA] via-white to-[#FFF1F2]/60 p-5 sm:p-6 space-y-4 shadow-[0_8px_28px_-8px_rgba(237,79,142,0.12)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#F9A8D4] via-[#DB2777] to-[#F472B6]"
        />

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <h1
              id={workspaceHeadingId}
              className="text-xl sm:text-2xl font-black tracking-tight text-gray-900"
            >
              Không gian học tập cá nhân
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Theo dõi tiến bộ, mục tiêu tự nguyện, bộ sưu tập huy hiệu và lịch sử thành tích riêng tư của bạn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-white px-3 py-1 text-xs font-semibold text-[#9D174D]">
              <Lock aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Chỉ mình bạn thấy</span>
            </span>

            {onCommunity && (
              <button
                type="button"
                onClick={onCommunity}
                className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#FBCFE8] bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#9D174D] hover:bg-[#FFF1F2] hover:border-[#F472B6] motion-safe:transition-[background-color,border-color,color] motion-safe:duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
              >
                <Users aria-hidden="true" className="w-4 h-4 shrink-0" />
                <span>Cộng đồng học tập</span>
              </button>
            )}

            {onPrivacy && (
              <button
                type="button"
                onClick={onPrivacy}
                className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#FBCFE8] bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#9D174D] hover:bg-[#FFF1F2] hover:border-[#F472B6] motion-safe:transition-[background-color,border-color,color] motion-safe:duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
              >
                <ShieldCheck aria-hidden="true" className="w-4 h-4 shrink-0" />
                <span>Quyền riêng tư và hỗ trợ</span>
              </button>
            )}
          </div>
        </div>

        <nav aria-labelledby={workspaceHeadingId}>
          <div
            role="tablist"
            aria-label="Các mục không gian học tập cá nhân"
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#FCE7F3] bg-white/95 p-1.5 shadow-2xs"
          >
            {visibleTabs.map((tab, index) => {
              const Icon = tab.icon;
              const isSelected = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(node) => {
                    tabRefs.current[tab.id] = node;
                  }}
                  type="button"
                  role="tab"
                  id={getTabId(tab.id)}
                  aria-selected={isSelected}
                  aria-controls={getPanelId(tab.id)}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onSectionChange(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={`relative shrink-0 whitespace-nowrap min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold motion-safe:transition-[background-color,color,border-color] motion-safe:duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-1 cursor-pointer ${
                    isSelected
                      ? 'bg-[#FFF1F2] text-[#9D174D] border border-[#F472B6] after:content-[""] after:absolute after:inset-x-3 after:bottom-0.5 after:border-b-[3px] after:border-[#DB2777] after:rounded-full'
                      : 'border border-transparent text-gray-700 hover:bg-[#FFF7FA] hover:text-[#9D174D]'
                  }`}
                >
                  <Icon aria-hidden={true} className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* 1. Overview Panel */}
      <div
        role="tabpanel"
        id={getPanelId('overview')}
        aria-labelledby={getTabId('overview')}
        data-workspace-panel="overview"
        hidden={activeSection !== 'overview'}
      >
        <PersonalProgress
          data={progress}
          loading={loading}
          error={errors.progress}
          onPeriodChange={onPeriodChange}
          onPause={onPause}
          onContinueLearning={onContinueLearning}
          onRetry={onRetry}
        />
      </div>

      {/* 2. Goals Panel (kept mounted while hidden to preserve unsaved local drafts) */}
      <div
        role="tabpanel"
        id={getPanelId('goals')}
        aria-labelledby={getTabId('goals')}
        data-workspace-panel="goals"
        hidden={activeSection !== 'goals'}
      >
        <div className="space-y-4">
          {goalSettingsProgress ? (
            <>
              {errors.progress && (
                <InlineErrorBanner message={errors.progress} onRetry={onRetry} />
              )}
              <GoalSettings
                dayGoal={goalSettingsProgress.dayGoal}
                weekGoal={goalSettingsProgress.weekGoal}
                nextWeekGoal={goalSettingsProgress.nextWeekGoal}
                newWordsSupported={goalSettingsProgress.newWordsSupported}
                reminder={goalSettingsProgress.reminder}
                onSaveGoal={onSaveGoal}
                onSaveReminder={onSaveReminder}
              />
            </>
          ) : loading ? (
            <SectionLoadingCard
              title="Mục tiêu & Nhắc học"
              description="Đang tải cài đặt mục tiêu..."
            />
          ) : errors.progress ? (
            <SectionErrorCard
              title="Chưa thể tải cài đặt mục tiêu"
              message={errors.progress}
              onRetry={onRetry}
              onContinueLearning={onContinueLearning}
            />
          ) : (
            <SectionEmptyCard
              title="Mục tiêu & Nhắc học"
              description="Chưa có dữ liệu mục tiêu để hiển thị. Bạn có thể tải lại trạng thái mới nhất."
              onRetry={onRetry}
              onContinueLearning={onContinueLearning}
            />
          )}
        </div>
      </div>

      {/* 3. Badges & Profile Appearance Panel (kept mounted while hidden to preserve unsaved drafts) */}
      <div
        role="tabpanel"
        id={getPanelId('badges')}
        aria-labelledby={getTabId('badges')}
        data-workspace-panel="badges"
        hidden={activeSection !== 'badges'}
      >
        <div className="space-y-6">
          {badges ? (
            <>
              {errors.badges && (
                <InlineErrorBanner message={errors.badges} onRetry={onRetry} />
              )}
              <BadgeCollection
                groups={badges.groups}
                selectedBadges={badges.appearance.selectedBadges}
                onSave={onSaveBadges}
              />
              <ProfileAppearance
                data={badges.appearance}
                onSave={onSaveAppearance}
              />
            </>
          ) : loading ? (
            <SectionLoadingCard
              title="Huy hiệu và hồ sơ"
              description="Đang tải bộ sưu tập huy hiệu..."
            />
          ) : errors.badges ? (
            <SectionErrorCard
              title="Chưa thể tải huy hiệu và hồ sơ"
              message={errors.badges}
              onRetry={onRetry}
              onContinueLearning={onContinueLearning}
            />
          ) : (
            <SectionEmptyCard
              title="Huy hiệu và hồ sơ"
              description="Chưa có dữ liệu huy hiệu để hiển thị. Bạn có thể tải lại trạng thái mới nhất."
              onRetry={onRetry}
              onContinueLearning={onContinueLearning}
            />
          )}
        </div>
      </div>

      {/* 4. Private 90-Day Achievement History Panel */}
      <div
        role="tabpanel"
        id={getPanelId('history')}
        aria-labelledby={getTabId('history')}
        data-workspace-panel="history"
        hidden={activeSection !== 'history'}
      >
        <AchievementHistoryView
          history={history}
          loading={loading}
          error={errors.history}
          onRetry={onRetry}
          onContinueLearning={onContinueLearning}
          onLoadMoreHistory={onLoadMoreHistory}
        />
      </div>

      {/* 5. Optional Activity Receipt Panel (only when hasActivity is true) */}
      {hasActivity && (
        <div
          role="tabpanel"
          id={getPanelId('activity')}
          aria-labelledby={getTabId('activity')}
          data-workspace-panel="activity"
          hidden={activeSection !== 'activity'}
        >
          <div className="space-y-4">
            <div className="rounded-[24px] border border-[#FBCFE8] bg-gradient-to-r from-[#FFF7FA] via-white to-[#FFF1F2]/70 p-5 space-y-1 shadow-[0_4px_20px_-6px_rgba(244,114,182,0.12)]">
              <h2 className="text-lg sm:text-xl font-black tracking-tight text-gray-900 flex items-center gap-2">
                <Sparkles aria-hidden="true" className="w-5 h-5 text-[#BE185D]" />
                <span>Kết quả hoạt động</span>
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Biên nhận thành tích đã ghi nhận cho hoạt động vừa hoàn thành của bạn.
              </p>
            </div>

            {activity ? (
              <>
                {errors.activity && (
                  <InlineErrorBanner message={errors.activity} onRetry={onRetry} />
                )}
                <SessionResult
                  result={activity}
                  scope="activity"
                  title="Kết quả hoạt động"
                />
              </>
            ) : loading ? (
              <SectionLoadingCard
                title="Kết quả hoạt động"
                description="Đang tải kết quả hoạt động..."
              />
            ) : errors.activity ? (
              <SectionErrorCard
                title="Chưa thể tải kết quả hoạt động"
                message={errors.activity}
                onRetry={onRetry}
                onContinueLearning={onContinueLearning}
              />
            ) : (
              <SectionEmptyCard
                title="Kết quả hoạt động"
                description="Chưa có biên nhận hoạt động nào để hiển thị. Bạn có thể tải lại trạng thái mới nhất."
                onRetry={onRetry}
                onContinueLearning={onContinueLearning}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default PersonalWorkspace;
