'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  Award,
  Brain,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  Gamepad2,
  HeartHandshake,
  Layers,
  Link2,
  Lock,
  Puzzle,
  RefreshCw,
  Route,
  Sparkles,
  Target,
  UserCheck,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type { CommunityPerson, LearningPublicProfileData } from '../communityTypes';

export interface LearningPublicProfileProps {
  data: LearningPublicProfileData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  accessExpired?: boolean;
}

const MAX_FEATURED_BADGES = 3;

interface FrameTitleMeta {
  label: string;
  frameClass: string;
}

const FRAME_TITLE_META: Record<number, FrameTitleMeta> = {
  5: {
    label: 'Khởi sắc',
    frameClass: 'border-2 border-accent bg-tint text-accent-text',
  },
  20: {
    label: 'Bền bước',
    frameClass:
      'border-2 border-accent ring-2 ring-tint-2 ring-offset-2 bg-tint text-accent-text',
  },
  50: {
    label: 'Vững nhịp',
    frameClass:
      'border-2 border-accent ring-2 ring-accent ring-offset-2 bg-tint text-accent-text',
  },
  100: {
    label: 'Đường dài',
    frameClass:
      'border-2 border-accent-hover ring-2 ring-accent ring-offset-2 bg-tint-2 text-accent-text',
  },
};

const BADGE_META: Record<
  string,
  {
    name: string;
    unit: string;
    icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }
> = {
  level_journey: { name: 'Hành trình tích lũy', unit: 'Level', icon: Route },
  streak_rhythm: { name: 'Nhịp học riêng', unit: 'ngày', icon: CalendarCheck },
  active_time: { name: 'Thời gian vun đắp', unit: 'giờ', icon: Clock },
  recall: { name: 'Nhớ lại sau khoảng nghỉ', unit: 'mục tiêu', icon: Brain },
  repair: { name: 'Gỡ từng nút thắt', unit: 'mục tiêu', icon: Puzzle },
  words: { name: 'Từng từ một', unit: 'từ/cụm', icon: Layers },
  synonyms: { name: 'Kết nối nghĩa', unit: 'mục tiêu', icon: Link2 },
  games: { name: 'Chơi để luyện', unit: 'đơn vị', icon: Gamepad2 },
  toeic: { name: 'Từng câu TOEIC', unit: 'câu hỏi', icon: ClipboardCheck },
  weekly_goals: { name: 'Giữ lời với mình', unit: 'tuần', icon: Target },
  founder: { name: 'Người đồng hành đầu tiên', unit: 'tri ân', icon: HeartHandshake },
};

function getInitials(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function ProfileAvatar({
  person,
  frameLevel,
}: {
  person: CommunityPerson;
  frameLevel: number | null;
}) {
  const [imgError, setImgError] = useState(false);
  const frameMeta = frameLevel !== null ? FRAME_TITLE_META[frameLevel] : null;
  const frameStyle = frameMeta
    ? frameMeta.frameClass
    : 'border border-line bg-tint text-accent-text';
  const hasAvatar = Boolean(person.avatarUrl && person.avatarUrl.trim().length > 0 && !imgError);

  return (
    <div
      data-avatar-frame={frameLevel !== null ? String(frameLevel) : 'none'}
      className={`relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full overflow-hidden ${frameStyle}`}
    >
      {hasAvatar ? (
        <img
          src={person.avatarUrl!}
          alt={`Ảnh đại diện của ${person.displayName}`}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span
          data-avatar-initials
          aria-label={`Chữ viết tắt của ${person.displayName}`}
          className="text-lg font-bold tracking-wide"
        >
          {getInitials(person.displayName)}
        </span>
      )}
    </div>
  );
}

export function LearningPublicProfile({
  data,
  loading,
  error,
  onRetry,
  accessExpired = false,
}: LearningPublicProfileProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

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
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const featuredBadges = data ? data.badges.slice(0, MAX_FEATURED_BADGES) : [];
  const frameMeta = data && data.avatarFrame !== null ? FRAME_TITLE_META[data.avatarFrame] : null;
  const titleMeta = data && data.titleLevel !== null ? FRAME_TITLE_META[data.titleLevel] : null;

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5 text-ink"
    >

      {accessExpired ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-line bg-tint p-6 text-center space-y-3"
        >
          <Lock className="mx-auto h-6 w-6 text-accent-text" aria-hidden={true} />
          <p className="text-base font-semibold text-ink">
            Hồ sơ công khai hiện không khả dụng
          </p>
          <p className="text-sm text-ink-2">
            Phiên truy cập đã hết hạn hoặc người học đã tắt chế độ hồ sơ công khai.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden={true} />
            Tải lại
          </button>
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
                Chưa thể tải hồ sơ công khai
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
          className="rounded-2xl border border-line bg-canvas p-5 space-y-3"
        >
          <p className="text-sm font-medium text-ink-2">Đang tải hồ sơ công khai...</p>
          <div className="h-16 rounded-xl bg-tint/50" aria-hidden="true" />
        </div>
      ) : data ? (
        <div data-motion-reveal className="space-y-5">
          {/* Identity + Selected Frame + Selected Title — Showcase Banner */}
          <div className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-[#FFF4F8] via-[#FCE7F3]/70 to-surface p-5 shadow-xs dark:from-[#241623] dark:via-[#2E1A2D] dark:to-surface sm:p-6">
            <div className="relative z-10 flex flex-wrap items-center gap-4">
              <ProfileAvatar person={data.person} frameLevel={data.avatarFrame} />

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-xl font-black tracking-tight text-ink">
                    {data.person.displayName}
                  </p>
                  <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-extrabold text-on-accent tabular-nums shadow-2xs">
                    Lv.{data.person.level}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {titleMeta && (
                    <span
                      data-profile-title
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-surface/90 px-3 py-1 font-bold text-accent-text"
                    >
                      <Award className="h-3.5 w-3.5 text-accent-text" aria-hidden={true} />
                      Danh hiệu: {titleMeta.label}
                    </span>
                  )}
                  {frameMeta && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/90 px-3 py-1 font-semibold text-ink-2">
                      Khung: {frameMeta.label}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* At most 3 featured badges */}
          <div className="space-y-3">
            <h3 className="text-sm font-black text-ink flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-accent-text" aria-hidden={true} />
              Huy hiệu nổi bật ({featuredBadges.length}/{MAX_FEATURED_BADGES})
            </h3>

            {featuredBadges.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-canvas-2/60 p-5 text-center text-sm text-ink-2">
                Người học chưa trưng bày huy hiệu nổi bật.
              </div>
            ) : (
              <ul
                aria-label="Huy hiệu nổi bật"
                className="grid grid-cols-1 gap-3 sm:grid-cols-3"
              >
                {featuredBadges.map((badge, index) => {
                  const meta = BADGE_META[badge.group];
                  const Icon = meta?.icon ?? Sparkles;
                  const label = meta?.name ?? badge.group;
                  const unit = meta?.unit ?? '';
                  return (
                    <li
                      key={`${badge.group}-${badge.milestone}-${index}`}
                      data-featured-badge
                      className="rounded-2xl border border-accent/25 bg-gradient-to-br from-surface to-tint/40 p-4 flex items-center gap-3 shadow-xs transition hover:-translate-y-0.5 hover:border-accent/50"
                    >
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-accent/25 bg-tint text-accent-text">
                        <Icon className="h-5 w-5" aria-hidden={true} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-ink">{label}</p>
                        <p className="text-xs font-semibold text-accent-text tabular-nums">
                          {badge.group === 'founder'
                            ? 'Biểu trưng tri ân'
                            : `Mốc ${badge.milestone.toLocaleString('vi-VN')}${unit ? ` ${unit}` : ''}`}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
