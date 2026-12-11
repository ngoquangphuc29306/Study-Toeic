'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Activity,
  AlertTriangle,
  Award,
  Clock,
  Lock,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type {
  CommunityPerson,
  LearningActivityData,
  LearningPublicCard,
} from '../communityTypes';

export interface RecentLearningActivityProps {
  data: LearningActivityData | null;
  loading: boolean;
  error: string | null;
  onMore: () => void;
  onRetry: () => void;
  onRevoke: (id: string) => Promise<void>;
  accessExpired?: boolean;
}

const MAX_COMPACT_PEOPLE = 5;

const GROUP_PUBLIC_TITLES: Record<string, string> = {
  daily_milestones: 'Dấu mốc học tập',
  level_journey: 'Hành trình tích lũy',
  streak_rhythm: 'Nhịp học riêng',
  active_time: 'Phiên học chủ động',
  recall: 'Nhớ lại sau khoảng nghỉ',
  repair: 'Gỡ từng nút thắt',
  words: 'Từng từ một',
  synonyms: 'Kết nối nghĩa',
  games: 'Chơi để luyện',
  toeic: 'Từng câu TOEIC',
  weekly_goals: 'Hoàn thành mục tiêu tuần',
  founder: 'Người đồng hành đầu tiên',
};

function isDailyMilestonesGroup(card: LearningPublicCard): boolean {
  return card.group === 'daily_milestones';
}

function getInitials(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatCompactTime(iso: string): string {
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

function describePublicActivity(card: LearningPublicCard): string {
  const groupName = GROUP_PUBLIC_TITLES[card.group] ?? 'Thành tích học tập';
  if (card.kind === 'session') {
    if (card.value !== null && card.unit.toLowerCase() === 'giây') {
      return `Chia sẻ tổng kết phiên học (${formatDurationSeconds(card.value)})`;
    }
    return `Chia sẻ tổng kết phiên học`;
  }
  if (card.kind === 'honor') {
    return `Được ghi nhận tại Đại sảnh · ${groupName}`;
  }
  if (card.milestone !== null) {
    return `Đạt mốc ${card.milestone.toLocaleString('vi-VN')} ${card.unit} · ${groupName}`;
  }
  if (card.value !== null) {
    return `${groupName} · ${card.value.toLocaleString('vi-VN')} ${card.unit}`;
  }
  return groupName;
}

function ActivityAvatar({ person }: { person: CommunityPerson }) {
  const [imgError, setImgError] = useState(false);
  const hasAvatar = Boolean(person.avatarUrl && person.avatarUrl.trim().length > 0 && !imgError);

  if (hasAvatar) {
    return (
      <img
        src={person.avatarUrl!}
        alt={`Ảnh đại diện của ${person.displayName}`}
        onError={() => setImgError(true)}
        className="h-9 w-9 shrink-0 rounded-full border border-line object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-tint text-xs font-semibold text-accent-text"
    >
      {getInitials(person.displayName)}
    </span>
  );
}

export function RecentLearningActivity({
  data,
  loading,
  error,
  onMore,
  onRetry,
  onRevoke,
  accessExpired = false,
}: RecentLearningActivityProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);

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
        { opacity: 0, y: motionTokens.distance.small },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.normal,
          ease: motionTokens.ease.standard,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const isHiddenByState = accessExpired || Boolean(error) || (loading && !data);
  const [expanded, setExpanded] = useState(false);

  // Compact view: newest order preserved as provided, max 5 distinct people
  const compactItems = useMemo(() => {
    if (!data || isHiddenByState) return [] as LearningPublicCard[];
    if (expanded) return data.items;
    const seenUsers = new Set<string>();
    const result: LearningPublicCard[] = [];
    for (const item of data.items) {
      if (seenUsers.has(item.person.userId)) continue;
      seenUsers.add(item.person.userId);
      result.push(item);
      if (result.length >= MAX_COMPACT_PEOPLE) break;
    }
    return result;
  }, [data, isHiddenByState, expanded]);

  const hasMore = Boolean(
    data && !isHiddenByState && (data.nextCursor !== null || data.items.length > compactItems.length),
  );

  const handleRevoke = async (id: string) => {
    setRevokeError(null);
    setRevokingId(id);
    try {
      await onRevoke(id);
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : 'Chưa thể gỡ thẻ hoạt động lúc này. Vui lòng thử lại.';
      setRevokeError(message);
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-4 text-ink"
    >
      {/* Compact Header */}
      <div data-motion-reveal className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h2 id={headingId} className="text-lg font-bold text-ink">
            Hoạt động học gần đây
          </h2>
          <p className="text-xs text-ink-2">
            Tối đa 5 người học gần nhất trong 7 ngày qua · chỉ hiển thị thẻ được chủ động chia sẻ.
          </p>
        </div>
        {data && !isHiddenByState && (
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2.5 py-1 text-xs text-ink-2 tabular-nums">
            <Clock className="h-3 w-3 text-accent-text" aria-hidden={true} />
            {formatCompactTime(data.asOf)}
          </span>
        )}
      </div>

      {revokeError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-fg/30 bg-rose-bg px-3.5 py-2.5 text-sm text-rose-fg flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-fg" aria-hidden={true} />
          <span>{revokeError}</span>
        </div>
      )}

      {accessExpired ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-line bg-tint p-5 text-center space-y-2.5"
        >
          <Lock className="mx-auto h-5 w-5 text-accent-text" aria-hidden={true} />
          <p className="text-sm font-semibold text-ink">
            Phiên xem hoạt động cộng đồng đã hết hạn
          </p>
          <p className="text-xs text-ink-2">
            Danh sách tạm ẩn để bảo vệ quyền riêng tư. Vui lòng tải lại để tiếp tục.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden={true} />
            Tải lại
          </button>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-fg/30 bg-rose-bg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-fg mt-0.5" aria-hidden={true} />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-rose-fg">
                Chưa thể tải hoạt động gần đây
              </p>
              <p className="text-xs text-rose-fg">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-fg/30 bg-surface px-3.5 py-2 text-xs font-semibold text-rose-fg hover:bg-rose-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden={true} />
            Thử lại
          </button>
        </div>
      ) : loading && !data ? (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="space-y-2 rounded-xl border border-line bg-canvas p-4"
        >
          <p className="text-xs font-medium text-ink-2">Đang tải hoạt động gần đây...</p>
          <div className="h-12 rounded-lg bg-tint/50" aria-hidden="true" />
          <div className="h-12 rounded-lg bg-tint/35" aria-hidden="true" />
        </div>
      ) : data ? (
        compactItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-canvas p-5 text-center text-sm text-ink-2">
            Chưa có hoạt động nào được chia sẻ trong 7 ngày gần đây.
          </div>
        ) : (
          <div data-motion-reveal className="space-y-3">
            <ol className="divide-y divide-line rounded-xl border border-line bg-surface">
              {compactItems.map((item) => {
                const KindIcon = item.kind === 'honor' ? Award : Sparkles;
                const isMilestoneGroup = isDailyMilestonesGroup(item);
                const revokeButtonText = isMilestoneGroup ? 'Gỡ nhóm hoạt động' : 'Gỡ thẻ';
                const revokeAriaLabel = isMilestoneGroup
                  ? 'Gỡ toàn bộ nhóm hoạt động dấu mốc học tập đã chia sẻ trong ngày này'
                  : 'Gỡ thẻ hoạt động của bạn';
                return (
                  <li
                    key={item.id}
                    data-activity-user={item.person.userId}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <ActivityAvatar person={item.person} />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-ink">
                            {item.person.displayName}
                          </span>
                          <span className="text-xs text-ink-2 tabular-nums">
                            Lv.{item.person.level}
                          </span>
                          {item.isMine && (
                            <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent-text">
                              Của bạn
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-ink flex items-center gap-1.5">
                          <KindIcon className="h-3.5 w-3.5 shrink-0 text-accent-text" aria-hidden={true} />
                          <span>{describePublicActivity(item)}</span>
                        </p>
                        {item.isMine && isMilestoneGroup && (
                          <p className="text-xs text-ink-2">
                            Gỡ sẽ ẩn toàn bộ nhóm hoạt động dấu mốc đã chia sẻ trong ngày này.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <time
                        dateTime={item.publishedAt}
                        className="text-xs text-ink-2 tabular-nums"
                      >
                        {formatCompactTime(item.publishedAt)}
                      </time>
                      {item.isMine && (
                        <button
                          type="button"
                          disabled={revokingId === item.id}
                          onClick={() => handleRevoke(item.id)}
                          aria-label={revokeAriaLabel}
                          className="toeic-pressable inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-fg/30 bg-rose-bg px-3 py-1.5 text-xs font-semibold text-rose-fg disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                          {revokingId === item.id ? 'Đang gỡ...' : revokeButtonText}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            {hasMore && (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => { setExpanded(true); if (data?.nextCursor !== null) onMore(); }}
                  className="toeic-pressable inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-accent-text hover:bg-tint disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                >
                  {loading ? 'Đang tải thêm...' : 'Xem thêm'}
                </button>
              </div>
            )}
          </div>
        )
      ) : null}
    </section>
  );
}
