'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Info,
  Lock,
  RefreshCw,
  Share2,
  Shield,
  ShieldAlert,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { useSlidingIndicator } from './useSlidingIndicator';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type { ProgressPeriod } from '../types';
import type {
  CommunitySection,
  LearningActivityData,
  LearningHallData,
  LearningLeaderboardData,
  LearningPublicProfileData,
  LearningSharePreviewData,
  LearningShareSource,
  LearningShareSourcesData,
  RankingCriterion,
} from '../communityTypes';
import { CommunityHighlights } from './CommunityHighlights';
import { LearningHall } from './LearningHall';
import { LearningLeaderboard } from './LearningLeaderboard';
import { LearningPublicProfile } from './LearningPublicProfile';
import { RecentLearningActivity } from './RecentLearningActivity';
import { SharePreview } from './SharePreview';
import { Pip } from '@/components/mascot/Pip';

export interface CommunityWorkspaceProps {
  section: CommunitySection;
  onSectionChange: (section: CommunitySection) => void;
  leaderboard: LearningLeaderboardData | null;
  hall: LearningHallData | null;
  activity: LearningActivityData | null;
  profile: LearningPublicProfileData | null;
  sources: LearningShareSourcesData | null;
  sharePreview: LearningSharePreviewData | null;
  criterion: RankingCriterion;
  period: ProgressPeriod;
  hallGroup: string;
  surface: 'feed' | 'hall';
  loading: boolean;
  accessExpired: boolean;
  errors: {
    leaderboard: string | null;
    hall: string | null;
    activity: string | null;
    profile: string | null;
    sources: string | null;
    share: string | null;
  };
  onFilter: (criterion: RankingCriterion, period: ProgressPeriod) => void;
  onHallFilter: (group: string) => void;
  onSurfaceChange: (surface: 'feed' | 'hall') => void;
  onMore: () => void;
  onRetry: () => void;
  onPrivacy: () => void;
  onBack: () => void;
  onPreview: (source: {
    sourceKind: LearningSharePreviewData['sourceKind'];
    sourceRef: string;
  }) => void;
  onPublish: (preview: LearningSharePreviewData) => Promise<void>;
  onCancelShare: () => void;
  onRevoke: (id: string) => Promise<void>;
}

interface CommunityTabItem {
  readonly id: CommunitySection;
  readonly label: string;
  readonly icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const COMMUNITY_TABS: readonly CommunityTabItem[] = [
  { id: 'leaderboard', label: 'Bảng xếp hạng', icon: Trophy },
  { id: 'hall', label: 'Đại sảnh', icon: Award },
  { id: 'activity', label: 'Hoạt động gần đây', icon: Activity },
  { id: 'share', label: 'Chia sẻ', icon: Share2 },
  { id: 'profile', label: 'Hồ sơ công khai của tôi', icon: UserCheck },
];

const SOURCE_GROUP_LABELS: Record<string, string> = {
  level_journey: 'Hành trình tích lũy',
  streak_rhythm: 'Nhịp học riêng',
  active_time: 'Thời gian vun đắp',
  recall: 'Nhớ lại sau khoảng nghỉ',
  repair: 'Gỡ từng nút thắt',
  words: 'Từng từ một',
  synonyms: 'Kết nối nghĩa',
  games: 'Chơi để luyện',
  toeic: 'Từng câu TOEIC',
  weekly_goals: 'Giữ lời với mình',
  founder: 'Người đồng hành đầu tiên',
  xp: 'Tích lũy XP',
  time: 'Thời gian học chủ động',
  regularity: 'Học đều đặn',
  daily_milestones: 'Dấu mốc học tập',
};

const SOURCE_KIND_LABELS: Record<LearningSharePreviewData['sourceKind'], string> = {
  achievement: 'Huy hiệu & cột mốc',
  goal: 'Mục tiêu tuần',
  session: 'Tổng kết phiên học',
  entry: 'Thứ hạng kỳ đã chốt',
  record: 'Kỷ lục toàn thời gian',
};

const SURFACE_CHOICES: readonly {
  value: 'feed' | 'hall';
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  {
    value: 'feed',
    label: 'Hoạt động cộng đồng (7 ngày)',
    description: 'Hiển thị ngắn gọn trong dòng hoạt động gần đây của cộng đồng.',
    icon: Sparkles,
  },
  {
    value: 'hall',
    label: 'Đại sảnh vinh danh',
    description: 'Hiển thị trong mục hành trình bền bỉ hoặc ghi nhận tại Đại sảnh.',
    icon: Award,
  },
];

function getSourceKey(source: Pick<LearningShareSource, 'sourceKind' | 'sourceRef'>): string {
  return `${source.sourceKind}:${source.sourceRef}`;
}

function getHumanGroupLabel(group: string): string {
  if (Object.prototype.hasOwnProperty.call(SOURCE_GROUP_LABELS, group)) {
    return SOURCE_GROUP_LABELS[group];
  }
  return 'Thành tích học tập';
}

function getHumanSourceKindLabel(kind: LearningSharePreviewData['sourceKind']): string {
  return SOURCE_KIND_LABELS[kind] ?? 'Nguồn học tập';
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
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

function formatDurationSeconds(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} giờ`);
  if (mins > 0) parts.push(`${mins} phút`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs} giây`);
  return parts.join(' ');
}

function formatSourceMilestoneSummary(source: LearningShareSource): string {
  if (source.group === 'founder') {
    return 'Biểu trưng tri ân';
  }
  if (source.milestone !== null) {
    const unit = source.unit.trim();
    return `Mốc ${source.milestone.toLocaleString('vi-VN')}${unit ? ` ${unit}` : ''}`;
  }
  if (source.value !== null) {
    const unit = source.unit.trim();
    if (unit.toLowerCase() === 'giây') {
      return formatDurationSeconds(source.value);
    }
    return `${source.value.toLocaleString('vi-VN')}${unit ? ` ${unit}` : ''}`;
  }
  return 'Ghi nhận thành tích học tập';
}

export function CommunityWorkspace({
  section,
  onSectionChange,
  leaderboard,
  hall,
  activity,
  profile,
  sources,
  sharePreview,
  criterion,
  period,
  hallGroup,
  surface,
  loading,
  accessExpired,
  errors,
  onFilter,
  onHallFilter,
  onSurfaceChange,
  onMore,
  onRetry,
  onPrivacy,
  onBack,
  onPreview,
  onPublish,
  onCancelShare,
  onRevoke,
}: CommunityWorkspaceProps) {
  const workspaceHeadingId = useId();
  const expiredHeadingId = useId();
  const tabIdPrefix = useId();
  const { containerRef: tabListRef, indicatorStyle, indicatorAnimated } =
    useSlidingIndicator<HTMLDivElement>(section);
  const shareHeadingId = useId();
  const surfaceGroupLabelId = useId();
  const sourceListLabelId = useId();
  const privateProfileHeadingId = useId();

  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<CommunitySection, HTMLButtonElement | null>>>({});
  const prevSectionRef = useRef<CommunitySection | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  // Preserved across errors so user does not lose chosen source
  const [selectedSourceKey, setSelectedSourceKey] = useState<string | null>(null);

  // Restrained crossfade when switching active panel (respects prefers-reduced-motion)
  useEffect(() => {
    if (accessExpired || !containerRef.current) return;
    if (prevSectionRef.current === null) {
      prevSectionRef.current = section;
      return;
    }
    if (prevSectionRef.current === section) return;
    prevSectionRef.current = section;

    const ctx = gsap.context(() => {
      const activePanel = containerRef.current?.querySelector<HTMLElement>(
        `[data-community-panel="${section}"]`,
      );
      if (!activePanel) return;
      if (prefersReducedMotion) {
        gsap.set(activePanel, { clearProps: 'opacity' });
        return;
      }
      gsap.fromTo(
        activePanel,
        { opacity: 0.78 },
        {
          opacity: 1,
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
          clearProps: 'opacity',
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, [accessExpired, section, prefersReducedMotion]);

  // Keep selected tab scrolled into view on narrow viewports
  useEffect(() => {
    if (accessExpired) return;
    const selectedTab = tabRefs.current[section];
    if (selectedTab && typeof selectedTab.scrollIntoView === 'function') {
      selectedTab.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [accessExpired, section]);

  const activeAsOf = useMemo(() => {
    if (accessExpired || loading) return null;
    if (section === 'leaderboard') {
      if (errors.leaderboard || !leaderboard || leaderboard.status === 'updating') return null;
      return leaderboard.asOf;
    }
    if (section === 'hall') {
      if (errors.hall || !hall) return null;
      return hall.asOf;
    }
    if (section === 'activity') {
      if (errors.activity || !activity) return null;
      return activity.asOf;
    }
    return null;
  }, [accessExpired, loading, section, errors, leaderboard, hall, activity]);

  const selectedSource = useMemo<LearningShareSource | null>(() => {
    if (!sources || !selectedSourceKey) return null;
    return sources.items.find((item) => getSourceKey(item) === selectedSourceKey) ?? null;
  }, [sources, selectedSourceKey]);

  // Access expired: fail-closed — hide ALL names, stats, badges, timestamps, and source choices
  if (accessExpired) {
    return (
      <section
        aria-labelledby={expiredHeadingId}
        data-workspace-state="access-expired"
        className="mx-auto max-w-2xl rounded-2xl border border-line bg-canvas-2 p-6 sm:p-8 text-left space-y-5"
      >
        <div role="status" aria-live="polite" className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-tint border border-line text-accent-text">
            <Lock aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="space-y-1.5">
            <h1
              id={expiredHeadingId}
              className="text-lg sm:text-xl font-black tracking-tight text-ink"
            >
              Phiên truy cập cộng đồng học tập đã hết hạn
            </h1>
            <p className="text-sm text-ink-2 leading-relaxed">
              Toàn bộ danh sách, chỉ số cộng đồng, hồ sơ và nguồn chia sẻ trước đó đã được ẩn để bảo
              vệ quyền riêng tư. Bạn có thể quay lại tiến độ cá nhân hoặc tải lại phiên mới.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={onBack}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Quay lại tiến độ cá nhân</span>
          </button>

          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 py-2.5 text-sm font-bold text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            <span>Thử tải lại</span>
          </button>
        </div>
      </section>
    );
  }

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    const count = COMMUNITY_TABS.length;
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
    const targetTab = COMMUNITY_TABS[targetIndex];
    if (!targetTab) return;
    tabRefs.current[targetTab.id]?.focus();
    onSectionChange(targetTab.id);
  };

  const getTabId = (id: CommunitySection) => `${tabIdPrefix}-tab-${id}`;
  const getPanelId = (id: CommunitySection) => `${tabIdPrefix}-panel-${id}`;

  const canRequestPreview = Boolean(
    selectedSource && !selectedSource.blocked && !loading,
  );

  const handlePreviewClick = () => {
    if (!selectedSource || selectedSource.blocked || loading) return;
    onPreview({
      sourceKind: selectedSource.sourceKind,
      sourceRef: selectedSource.sourceRef,
    });
  };

  return (
    <div
      ref={containerRef}
      data-workspace-state="active"
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="mx-auto max-w-[1760px] space-y-6 text-left"
    >
      {/* Workspace Header: Back to Personal Progress, Voluntary Framing, asOf Semantics, Tabs */}
      <header className="space-y-4">

        {/* Top priority utility row: Back to Personal Progress + Privacy + Voluntary/asOf badges */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2 text-xs sm:text-sm font-bold text-accent-text hover:bg-tint hover:border-accent motion-safe:transition-[background-color,border-color] motion-safe:duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>Quay lại tiến độ cá nhân</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-accent-text">
              <Users aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>Cộng đồng tự nguyện</span>
            </span>

            {activeAsOf && (
              <span
                data-community-as-of={activeAsOf}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink-2 tabular-nums"
              >
                <Clock aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent-text" />
                <span>Cập nhật định kỳ tại {formatDateTime(activeAsOf)}</span>
              </span>
            )}

            <button
              type="button"
              onClick={onPrivacy}
              className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-xs sm:text-sm font-semibold text-accent-text hover:bg-tint hover:border-accent motion-safe:transition-[background-color,border-color] motion-safe:duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
            >
              <Shield aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>Quyền riêng tư</span>
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-[#FFF4F8] via-[#FCE7F3]/75 to-[#FFF9FB] px-6 py-6 shadow-[0_14px_36px_rgba(236,72,153,0.10)] dark:from-[#241623] dark:via-[#2E1A2D] dark:to-[#1C121D] sm:px-8 sm:py-7">
          <svg
            aria-hidden="true"
            viewBox="0 0 800 220"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-55 dark:opacity-25"
          >
            <path
              d="M0,175 C210,120 420,210 620,138 C710,108 765,122 800,142 L800,220 L0,220 Z"
              fill="var(--tint)"
            />
            <circle cx="670" cy="48" r="56" fill="var(--accent)" fillOpacity="0.08" />
          </svg>

          <div className="relative z-10 flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div className="max-w-2xl space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-xs font-extrabold text-accent-text shadow-2xs backdrop-blur-xs">
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                Cùng nhau tiến bộ
              </span>
              <h1
                id={workspaceHeadingId}
                className="text-2xl sm:text-3xl font-black tracking-tight text-balance text-ink"
              >
                {section === 'leaderboard' ? 'Bảng xếp hạng' : 'Cộng đồng học tập'}
              </h1>
              <p className="text-sm font-medium text-ink-2 leading-relaxed">
                Ghi nhận nỗ lực, duy trì nhịp học và cùng tiến gần hơn đến mục tiêu TOEIC.
                Cấp độ phản ánh hành trình tích lũy, không đại diện cho trình độ tiếng Anh.
              </p>
            </div>
            <div className="hidden shrink-0 md:block">
              <Pip mood="cheer" className="h-40 w-32" />
            </div>
          </div>
        </div>

        {/* Single-row Accessible Keyboard & Responsive Tablist */}
        <nav aria-labelledby={workspaceHeadingId}>
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="Các mục cộng đồng học tập"
            className="relative flex flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl bg-tint/60 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {indicatorStyle && (
              <span
                aria-hidden="true"
                style={indicatorStyle}
                className={`pointer-events-none absolute left-0 top-1 bottom-1 rounded-xl bg-surface shadow-[0_1px_3px_rgba(157,23,77,0.18)] ${
                  indicatorAnimated
                    ? 'motion-safe:transition-[transform,width] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]'
                    : ''
                } motion-reduce:transition-none`}
              />
            )}
            {COMMUNITY_TABS.map((tab, index) => {
              const Icon = tab.icon;
              const isSelected = section === tab.id;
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
                  className={`relative z-10 shrink-0 whitespace-nowrap min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold motion-safe:transition-colors motion-safe:duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 cursor-pointer ${
                    isSelected ? 'text-accent-text' : 'text-ink-2 hover:text-accent-text'
                  }`}
                >
                  <Icon aria-hidden={true} className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Active Section Panel */}
      {section === 'leaderboard' && (
        <div
          role="tabpanel"
          id={getPanelId('leaderboard')}
          aria-labelledby={getTabId('leaderboard')}
          data-community-panel="leaderboard"
          className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]"
        >
          <LearningLeaderboard
            data={loading ? null : leaderboard}
            loading={loading}
            error={errors.leaderboard}
            criterion={criterion}
            period={period}
            onFilter={onFilter}
            onMore={onMore}
            onRetry={onRetry}
            onPrivacy={onPrivacy}
            accessExpired={false}
          />
          <CommunityHighlights hall={hall} activity={activity} errors={errors} onOpen={onSectionChange} />
        </div>
      )}

      {section === 'hall' && (
        <div
          role="tabpanel"
          id={getPanelId('hall')}
          aria-labelledby={getTabId('hall')}
          data-community-panel="hall"
          data-hall-group={hallGroup}
        >
          <LearningHall
            data={loading ? null : hall}
            loading={loading}
            error={errors.hall}
            onMore={onMore}
            onRetry={onRetry}
            onRevoke={onRevoke}
            onFilter={onHallFilter}
            accessExpired={false}
          />
        </div>
      )}

      {section === 'activity' && (
        <div
          role="tabpanel"
          id={getPanelId('activity')}
          aria-labelledby={getTabId('activity')}
          data-community-panel="activity"
        >
          <RecentLearningActivity
            data={loading ? null : activity}
            loading={loading}
            error={errors.activity}
            onMore={onMore}
            onRetry={onRetry}
            onRevoke={onRevoke}
            accessExpired={false}
          />
        </div>
      )}

      {section === 'share' && (
        <div
          role="tabpanel"
          id={getPanelId('share')}
          aria-labelledby={getTabId('share')}
          data-community-panel="share"
          className="space-y-5"
        >
          {/* Private Share Source Picker + Surface Choice + Explicit Preview */}
          <section
            aria-labelledby={shareHeadingId}
            className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5 text-ink"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 id={shareHeadingId} className="text-xl font-bold text-ink">
                  Chọn thành tích để xem trước và chia sẻ
                </h2>
                <p className="text-sm text-ink-2 leading-relaxed max-w-2xl">
                  Danh sách dưới đây chỉ hiển thị riêng cho bạn. Hệ thống không tự động đăng — bạn
                  luôn chọn nguồn, chọn nơi hiển thị và xem trước thẻ trước khi xác nhận chia sẻ.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas-2 px-3 py-1 text-xs font-semibold text-accent-text">
                <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Danh sách nguồn riêng tư</span>
              </span>
            </div>

            {/* Surface Choice: Feed vs Hall */}
            <div className="space-y-2">
              <p
                id={surfaceGroupLabelId}
                className="text-xs font-bold uppercase tracking-wide text-ink-2"
              >
                Chọn nơi hiển thị thẻ
              </p>
              <div
                role="group"
                aria-labelledby={surfaceGroupLabelId}
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              >
                {SURFACE_CHOICES.map((choice) => {
                  const Icon = choice.icon;
                  const isActive = surface === choice.value;
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onSurfaceChange(choice.value)}
                      className={`toeic-pressable min-h-[44px] scroll-my-4 flex items-start gap-3 rounded-2xl border p-3.5 text-left motion-safe:transition-[background-color,border-color] motion-safe:duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer ${
                        isActive
                          ? 'border-accent bg-tint text-accent-text shadow-xs'
                          : 'border-line bg-surface text-ink hover:border-accent hover:bg-canvas'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                          isActive
                            ? 'border-accent bg-surface text-accent-text'
                            : 'border-line bg-canvas text-accent-text'
                        }`}
                      >
                        <Icon aria-hidden={true} className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="flex items-center justify-between gap-2 text-sm font-bold">
                          <span>{choice.label}</span>
                          {isActive && (
                            <Check
                              aria-hidden="true"
                              className="h-4 w-4 shrink-0 text-accent-text"
                            />
                          )}
                        </span>
                        <span className="block text-xs text-ink-2 leading-relaxed">
                          {choice.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sources Error Banner (keeps current selection if sources already loaded) */}
            {errors.sources && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-fg/30 bg-rose-bg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0 text-rose-fg mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-rose-fg">
                      Chưa thể tải danh sách nguồn chia sẻ
                    </p>
                    <p className="text-sm text-rose-fg">{errors.sources}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRetry}
                  className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-fg/30 bg-surface px-4 py-2 text-sm font-semibold text-rose-fg hover:bg-rose-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                >
                  <RefreshCw aria-hidden="true" className="h-4 w-4" />
                  <span>Thử lại</span>
                </button>
              </div>
            )}

            {/* Source Picker Body: Loading hides old choices */}
            {loading ? (
              <div
                role="status"
                aria-live="polite"
                aria-busy="true"
                className="rounded-2xl border border-line bg-canvas p-5 space-y-3"
              >
                <p className="text-sm font-medium text-ink-2">
                  Đang tải danh sách thành tích có thể chia sẻ...
                </p>
                <div className="space-y-2.5" aria-hidden="true">
                  <div className="h-16 rounded-xl bg-tint/60" />
                  <div className="h-16 rounded-xl bg-tint/40" />
                </div>
              </div>
            ) : sources && sources.items.length === 0 ? (
              <div
                data-share-sources-empty=""
                className="rounded-2xl border border-dashed border-line bg-canvas p-6 text-center space-y-3"
              >
                <p className="text-base font-bold text-ink">
                  Chưa có thành tích nào đủ điều kiện để chia sẻ
                </p>
                <p className="mx-auto max-w-md text-sm text-ink-2 leading-relaxed">
                  Khi bạn hoàn thành cột mốc, mục tiêu tuần hoặc phiên học hợp lệ theo cài đặt quyền
                  riêng tư, danh sách sẽ xuất hiện tại đây để bạn chủ động xem trước.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onPrivacy}
                    className="toeic-pressable min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                  >
                    <Shield aria-hidden="true" className="h-4 w-4" />
                    <span>Kiểm tra quyền riêng tư</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="toeic-pressable min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-2 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                  >
                    <RefreshCw aria-hidden="true" className="h-4 w-4" />
                    <span>Tải lại</span>
                  </button>
                </div>
              </div>
            ) : sources && sources.items.length > 0 ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p
                    id={sourceListLabelId}
                    className="text-xs font-bold uppercase tracking-wide text-ink-2"
                  >
                    Thành tích của bạn ({sources.items.length})
                  </p>
                  <ul
                    aria-labelledby={sourceListLabelId}
                    className="space-y-2.5"
                  >
                    {sources.items.map((source) => {
                      const key = getSourceKey(source);
                      const isSelected = selectedSourceKey === key;
                      const groupLabel = getHumanGroupLabel(source.group);
                      const kindLabel = getHumanSourceKindLabel(source.sourceKind);
                      const milestoneSummary = formatSourceMilestoneSummary(source);
                      const formattedTime = formatDateTime(source.achievedAt);
                      const isBlocked = Boolean(source.blocked);

                      return (
                        <li key={key}>
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedSourceKey(key)}
                            className={`toeic-pressable w-full min-h-[44px] scroll-my-4 rounded-2xl border p-4 text-left motion-safe:transition-[background-color,border-color] motion-safe:duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer ${
                              isSelected
                                ? isBlocked
                                  ? 'border-no-text bg-no-bg/70'
                                  : 'border-accent bg-tint/80 shadow-xs'
                                : isBlocked
                                  ? 'border-no-text/30 bg-no-bg/30 hover:border-no-text/30'
                                  : 'border-line bg-surface hover:border-accent hover:bg-canvas'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2.5">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-accent-text">
                                    {kindLabel}
                                  </span>

                                  {source.published && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-ok-text/30 bg-ok-bg px-2.5 py-0.5 text-[11px] font-semibold text-ok-text">
                                      <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                                      <span>Đã chia sẻ</span>
                                    </span>
                                  )}

                                  {source.revoked && !source.published && (
                                    <span className="inline-flex items-center rounded-full border border-line bg-canvas-2 px-2.5 py-0.5 text-[11px] font-semibold text-ink-2">
                                      Đã từng gỡ
                                    </span>
                                  )}

                                  {isBlocked && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-no-text/30 bg-no-bg px-2.5 py-0.5 text-[11px] font-semibold text-no-text">
                                      <ShieldAlert aria-hidden="true" className="h-3 w-3" />
                                      <span>Chưa thể chia sẻ</span>
                                    </span>
                                  )}
                                </div>

                                <p className="text-sm sm:text-base font-bold text-ink">
                                  {groupLabel}
                                </p>
                                <p className="text-xs sm:text-sm font-medium text-ink-2 tabular-nums">
                                  {milestoneSummary}
                                </p>
                              </div>

                              <div className="flex flex-col items-end gap-1.5 shrink-0">
                                <time
                                  dateTime={source.achievedAt}
                                  className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-2 tabular-nums"
                                >
                                  <Clock aria-hidden="true" className="h-3.5 w-3.5 text-accent-text" />
                                  <span>{formattedTime}</span>
                                </time>

                                {isSelected && (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-accent-text">
                                    <Check aria-hidden="true" className="h-3.5 w-3.5" />
                                    <span>Đang chọn</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {source.blocked && (
                              <p className="mt-2.5 rounded-xl border border-no-text/30 bg-no-bg px-3 py-2 text-xs text-no-text leading-relaxed">
                                {source.blocked}
                              </p>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Pagination for Share Sources */}
                {sources.nextCursor !== null && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={onMore}
                      className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                    >
                      <span>Xem thêm nguồn chia sẻ</span>
                    </button>
                  </div>
                )}

                {/* Explicit Preview Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-line pt-4">
                  <div className="text-xs sm:text-sm text-ink-2 leading-relaxed">
                    {!selectedSource ? (
                      <span>Chọn một thành tích ở trên, sau đó bấm Xem trước thẻ chia sẻ.</span>
                    ) : selectedSource.blocked ? (
                      <span
                        role="status"
                        aria-live="polite"
                        className="font-medium text-no-text"
                      >
                        Không thể xem trước mục này: {selectedSource.blocked}
                      </span>
                    ) : (
                      <span>
                        Đã chọn{' '}
                        <strong className="font-semibold text-ink">
                          {getHumanGroupLabel(selectedSource.group)}
                        </strong>{' '}
                        ({formatSourceMilestoneSummary(selectedSource)}).
                        {selectedSource.published
                          ? ' Nhóm hoặc mục này từng được chia sẻ; bạn vẫn có thể xem trước mốc mới hơn hoặc nơi hiển thị khác.'
                          : ''}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!canRequestPreview}
                    onClick={handlePreviewClick}
                    className="toeic-pressable min-h-[44px] shrink-0 scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                  >
                    <Eye aria-hidden="true" className="h-4 w-4" />
                    <span>Xem trước thẻ chia sẻ</span>
                  </button>
                </div>
              </div>
            ) : !errors.sources ? (
              <div className="rounded-2xl border border-dashed border-line bg-canvas p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-sm text-ink-2">
                  Chưa tải được danh sách nguồn chia sẻ. Bạn có thể tải lại để kiểm tra các thành
                  tích đủ điều kiện.
                </p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                >
                  <RefreshCw aria-hidden="true" className="h-4 w-4" />
                  <span>Tải lại</span>
                </button>
              </div>
            ) : null}
          </section>

          {/* U05 SharePreview (explicit confirm + internal sensitive checkbox) */}
          {(sharePreview !== null || errors.share !== null) && (
            <SharePreview
              data={loading ? null : sharePreview}
              loading={loading}
              error={errors.share}
              onPublish={onPublish}
              onCancel={onCancelShare}
              onRetry={onRetry}
              accessExpired={false}
            />
          )}
        </div>
      )}

      {section === 'profile' && (
        <div
          role="tabpanel"
          id={getPanelId('profile')}
          aria-labelledby={getTabId('profile')}
          data-community-panel="profile"
          className="space-y-4"
        >
          {!loading && !errors.profile && profile === null ? (
            <section
              aria-labelledby={privateProfileHeadingId}
              data-profile-state="private"
              className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4 text-ink"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-tint text-accent-text">
                  <Lock aria-hidden="true" className="h-5 w-5" />
                </span>
                <div className="space-y-1">
                  <h2 id={privateProfileHeadingId} className="text-lg font-bold text-ink">
                    Hồ sơ công khai của bạn đang ở chế độ riêng tư
                  </h2>
                  <p className="text-sm text-ink-2 leading-relaxed">
                    Hiện chưa có thông tin công khai nào được hiển thị với cộng đồng. Toàn bộ tiến
                    bộ và huy hiệu cá nhân của bạn vẫn được lưu giữ riêng tư; bạn có thể bật hồ sơ
                    công khai trong cài đặt quyền riêng tư bất cứ lúc nào.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onPrivacy}
                  className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                >
                  <Shield aria-hidden="true" className="h-4 w-4" />
                  <span>Mở cài đặt quyền riêng tư</span>
                </button>
                <button
                  type="button"
                  onClick={onRetry}
                  className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                >
                  <RefreshCw aria-hidden="true" className="h-4 w-4" />
                  <span>Tải lại</span>
                </button>
              </div>
            </section>
          ) : (
            <>
              <LearningPublicProfile
                data={loading ? null : profile}
                loading={loading}
                error={errors.profile}
                onRetry={onRetry}
                accessExpired={false}
              />

              {!loading && !errors.profile && profile !== null && (
                <div className="rounded-2xl border border-line bg-canvas px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs text-ink-2">
                  <span className="flex items-start gap-2">
                    <Info aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-text mt-0.5" />
                    <span>
                      Đây là góc nhìn công khai của hồ sơ bạn. Cấp độ chỉ phản ánh quá trình tự học
                      đều đặn, không đại diện cho trình độ hay điểm TOEIC.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onPrivacy}
                    className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
                  >
                    <Shield aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Quản lý quyền riêng tư</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default CommunityWorkspace;
