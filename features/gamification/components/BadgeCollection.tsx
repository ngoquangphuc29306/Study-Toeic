'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  Brain,
  CalendarCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Gamepad2,
  HeartHandshake,
  Layers,
  Link2,
  Puzzle,
  Route,
  Sparkles,
  Target,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type { BadgeGroupCode, BadgeGroupView } from '../types';

export interface BadgeCollectionProps {
  groups: BadgeGroupView[];
  selectedBadges: string[];
  onSave: (ids: string[]) => Promise<void>;
}

const MAX_SELECTED_BADGES = 3;

interface BadgeGroupMeta {
  name: string;
  unit: string;
  conditionText: string;
  note?: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  isFounder?: boolean;
}

const BADGE_GROUP_ORDER: readonly BadgeGroupCode[] = [
  'level_journey',
  'streak_rhythm',
  'active_time',
  'recall',
  'repair',
  'words',
  'synonyms',
  'games',
  'toeic',
  'weekly_goals',
  'founder',
];

const BADGE_GROUP_META: Record<BadgeGroupCode, BadgeGroupMeta> = {
  level_journey: {
    name: 'Hành trình tích lũy',
    unit: 'Level',
    conditionText: 'Đạt Level 5 / 20 / 50 / 100',
    icon: Route,
  },
  streak_rhythm: {
    name: 'Nhịp học riêng',
    unit: 'ngày',
    conditionText: 'Chuỗi học đã xác nhận 7 / 30 / 100 ngày',
    note: 'Ngày Freeze không làm tăng số ngày của chuỗi.',
    icon: CalendarCheck,
  },
  active_time: {
    name: 'Thời gian vun đắp',
    unit: 'giờ',
    conditionText: '1 / 10 / 50 giờ học chủ động hợp lệ',
    icon: Clock,
  },
  recall: {
    name: 'Nhớ lại sau khoảng nghỉ',
    unit: 'Target',
    conditionText: '10 / 30 / 100 mục tiêu nhớ lại có bằng chứng hợp lệ',
    icon: Brain,
  },
  repair: {
    name: 'Gỡ từng nút thắt',
    unit: 'Target',
    conditionText: '10 / 30 / 100 mục tiêu từng sai được khắc phục hợp lệ',
    icon: Puzzle,
  },
  words: {
    name: 'Từng từ một',
    unit: 'từ/cụm',
    conditionText: '50 / 200 / 500 từ/cụm khác nhau học hợp lệ',
    icon: Layers,
  },
  synonyms: {
    name: 'Kết nối nghĩa',
    unit: 'mục tiêu',
    conditionText: '20 / 100 / 300 mục tiêu đồng nghĩa',
    icon: Link2,
  },
  games: {
    name: 'Chơi để luyện',
    unit: 'đơn vị',
    conditionText: '50 / 200 / 500 đơn vị học hợp lệ khác nhau',
    icon: Gamepad2,
  },
  toeic: {
    name: 'Từng câu TOEIC',
    unit: 'câu hỏi',
    conditionText: '50 / 200 / 500 mục tiêu câu hỏi khác nhau',
    icon: ClipboardCheck,
  },
  weekly_goals: {
    name: 'Giữ lời với mình',
    unit: 'tuần',
    conditionText: '1 / 4 / 12 tuần hoàn thành mục tiêu',
    note: 'Số tuần cộng dồn không nhất thiết liên tiếp.',
    icon: Target,
  },
  founder: {
    name: 'Người đồng hành đầu tiên',
    unit: 'tri ân',
    conditionText: 'Tài khoản đồng hành trước mốc ra mắt',
    note: 'Biểu trưng tri ân riêng, không phân bậc I/II/III và không nâng cấp.',
    icon: HeartHandshake,
    isFounder: true,
  },
};

type MedalTier = 'none' | 'I' | 'II' | 'III' | 'III_100' | 'founder';

function resolveGroupTier(group: BadgeGroupView): {
  tier: MedalTier;
  tierLabel: string;
  latestAchieved: BadgeGroupView['milestones'][number] | null;
  nextMilestone: BadgeGroupView['milestones'][number] | null;
} {
  const achieved = group.milestones.filter(
    (m) => m.achievementId !== null && m.achievedAt !== null,
  );
  const latestAchieved = achieved.length > 0 ? achieved[achieved.length - 1] : null;
  const nextMilestone =
    group.milestones.find((m) => m.achievementId === null || m.achievedAt === null) ?? null;

  if (group.code === 'founder') {
    return {
      tier: latestAchieved ? 'founder' : 'none',
      tierLabel: latestAchieved ? 'Biểu trưng tri ân' : 'Chưa đạt',
      latestAchieved,
      nextMilestone,
    };
  }

  if (achieved.length === 0) {
    return {
      tier: 'none',
      tierLabel: 'Chưa đạt',
      latestAchieved: null,
      nextMilestone,
    };
  }

  if (group.code === 'level_journey') {
    const has100 = achieved.some((m) => m.value >= 100);
    const has50 = achieved.some((m) => m.value >= 50);
    const has20 = achieved.some((m) => m.value >= 20);
    if (has100) {
      return {
        tier: 'III_100',
        tierLabel: 'Bậc III · Mốc 100',
        latestAchieved,
        nextMilestone,
      };
    }
    if (has50) {
      return {
        tier: 'III',
        tierLabel: 'Bậc III · Mốc 50',
        latestAchieved,
        nextMilestone,
      };
    }
    if (has20) {
      return {
        tier: 'II',
        tierLabel: 'Bậc II · Mốc 20',
        latestAchieved,
        nextMilestone,
      };
    }
    return {
      tier: 'I',
      tierLabel: 'Bậc I · Mốc 5',
      latestAchieved,
      nextMilestone,
    };
  }

  if (achieved.length >= 3) {
    return { tier: 'III', tierLabel: 'Bậc III', latestAchieved, nextMilestone };
  }
  if (achieved.length === 2) {
    return { tier: 'II', tierLabel: 'Bậc II', latestAchieved, nextMilestone };
  }
  return { tier: 'I', tierLabel: 'Bậc I', latestAchieved, nextMilestone };
}

function formatAchievedDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(parsed);
  } catch {
    return iso;
  }
}

function LaurelLeaves() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 80"
      className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] text-[#DB2777]/75"
      fill="none"
    >
      <path
        d="M16 54C10 46 9 34 15 24M14 48C9 47 7 43 9 39M13 38C8 36 7 31 11 28"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M64 54C70 46 71 34 65 24M66 48C71 47 73 43 71 39M67 38C72 36 73 31 69 28"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FounderPetals() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 80"
      className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] text-[#EC4899]/60"
      fill="none"
    >
      <circle cx="40" cy="8" r="3" fill="currentColor" />
      <circle cx="72" cy="40" r="3" fill="currentColor" />
      <circle cx="40" cy="72" r="3" fill="currentColor" />
      <circle cx="8" cy="40" r="3" fill="currentColor" />
    </svg>
  );
}

function MedalEmblem({
  tier,
  Icon,
  supported,
}: {
  tier: MedalTier;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  supported: boolean;
}) {
  const isTierII = tier === 'II';
  const isTierIII = tier === 'III' || tier === 'III_100';
  const isFounder = tier === 'founder';

  let ringClass = 'border-2 border-dashed border-slate-300 bg-slate-50 text-slate-500';
  if (!supported) {
    ringClass = 'border-2 border-dotted border-slate-300 bg-slate-100 text-slate-500';
  } else if (tier === 'I') {
    // Tier I: single border
    ringClass = 'border-2 border-[#F472B6] bg-[#FFF1F2] text-[#BE185D]';
  } else if (isTierII) {
    // Tier II: double border
    ringClass = 'border-2 border-[#DB2777] ring-2 ring-[#F9A8D4] ring-offset-2 bg-[#FCE7F3] text-[#9D174D]';
  } else if (tier === 'III') {
    // Tier III: double border + leaves
    ringClass = 'border-2 border-[#BE185D] ring-2 ring-[#F472B6] ring-offset-2 bg-[#FCE7F3] text-[#9D174D]';
  } else if (tier === 'III_100') {
    // Level 100: Tier III double border + leaves + distinct 100 seal
    ringClass = 'border-2 border-[#9D174D] ring-2 ring-[#DB2777] ring-offset-2 bg-[#FBCFE8] text-[#831843]';
  } else if (isFounder) {
    ringClass = 'border-2 border-[#EC4899] ring-2 ring-[#FBCFE8] ring-offset-2 bg-[#FFF0F6] text-[#BE185D]';
  }

  return (
    <div
      data-medal-tier={tier}
      className="relative flex h-14 w-14 shrink-0 items-center justify-center"
    >
      {isTierIII && <LaurelLeaves />}
      {isFounder && <FounderPetals />}
      <div
        className={`relative flex h-12 w-12 items-center justify-center rounded-full motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-reduce:transition-none motion-reduce:transform-none ${
          supported ? 'motion-safe:group-hover:scale-[1.04] motion-safe:group-focus-within:scale-[1.04]' : ''
        } ${ringClass}`}
      >
        <Icon aria-hidden={true} className="h-5 w-5" />
      </div>

      {(tier === 'I' || tier === 'II' || tier === 'III' || tier === 'III_100') && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -right-1 inline-flex min-w-[22px] items-center justify-center rounded-full border border-[#FBCFE8] bg-white px-1.5 py-0.5 text-[10px] font-black text-[#9D174D] shadow-2xs"
        >
          {tier === 'III_100' ? 'III' : tier}
        </span>
      )}

      {tier === 'III_100' && (
        <span
          data-level-100-seal="true"
          aria-hidden="true"
          className="absolute -top-1.5 -right-2 inline-flex items-center justify-center rounded-full bg-[#9D174D] px-1.5 py-0.5 text-[10px] font-black text-white shadow-xs tabular-nums"
        >
          100
        </span>
      )}
    </div>
  );
}

export function BadgeCollection({
  groups,
  selectedBadges,
  onSave,
}: BadgeCollectionProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  // Map valid achieved achievement IDs from the groups prop
  const validAchievedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const group of groups) {
      if (!group.supported) continue;
      for (const m of group.milestones) {
        if (m.achievementId && m.achievedAt) {
          ids.add(m.achievementId);
        }
      }
    }
    return ids;
  }, [groups]);

  // Local draft preserves selections across save errors
  const [draftSelected, setDraftSelected] = useState<string[]>(() =>
    selectedBadges
      .filter((id) => validAchievedIds.has(id))
      .slice(0, MAX_SELECTED_BADGES),
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const orderedGroups = useMemo(() => {
    const byCode = new Map(groups.map((g) => [g.code, g]));
    return BADGE_GROUP_ORDER.map((code) => byCode.get(code)).filter(
      (g): g is BadgeGroupView => Boolean(g),
    );
  }, [groups]);

  // Restrained one-time first-entry reveal
  useEffect(() => {
    if (hasRevealedRef.current || !sectionRef.current) return;
    hasRevealedRef.current = true;

    const ctx = gsap.context(() => {
      const items = sectionRef.current?.querySelectorAll<HTMLElement>('[data-motion-reveal]');
      if (!items || items.length === 0) return;
      if (prefersReducedMotion) {
        gsap.set(items, { clearProps: 'opacity,transform' });
        return;
      }
      gsap.fromTo(
        items,
        { opacity: 0, y: motionTokens.distance.medium },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.normal,
          ease: motionTokens.ease.standard,
          stagger: 0.03,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  // Short save-status / error transition
  useEffect(() => {
    if ((!saveError && !savedNotice) || !sectionRef.current) return;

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
  }, [prefersReducedMotion, saveError, savedNotice]);

  const toggleBadgeSelection = (achievementId: string) => {
    if (!validAchievedIds.has(achievementId) || saving) return;
    setSaveError(null);
    setSavedNotice(null);
    setDraftSelected((prev) => {
      if (prev.includes(achievementId)) {
        return prev.filter((id) => id !== achievementId);
      }
      if (prev.length >= MAX_SELECTED_BADGES) {
        return prev;
      }
      return [...prev, achievementId];
    });
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    setSavedNotice(null);

    const sanitized = draftSelected
      .filter((id) => validAchievedIds.has(id))
      .slice(0, MAX_SELECTED_BADGES);

    try {
      await onSave(sanitized);
      setSavedNotice('Đã lưu lựa chọn huy hiệu nổi bật.');
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể lưu lựa chọn huy hiệu lúc này. Lựa chọn của bạn vẫn được giữ nguyên.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="space-y-5 text-left"
    >
      {/* Header & Selection Summary */}
      <div
        data-motion-reveal=""
        className="rounded-2xl border border-[#FBCFE8] bg-[#FFF8FB] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="space-y-1">
          <h2
            id={headingId}
            className="text-xl sm:text-2xl font-black tracking-tight text-balance text-gray-900 flex items-center gap-2"
          >
            <Sparkles aria-hidden="true" className="w-5 h-5 text-[#BE185D]" />
            <span>Bộ sưu tập huy hiệu</span>
          </h2>
          <p className="text-xs sm:text-sm text-gray-600">
            Chọn tối đa 3 huy hiệu đã đạt để trưng bày trên hồ sơ cá nhân. Bỏ chọn huy hiệu nổi bật không làm mất lịch sử đã đạt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span
            aria-live="polite"
            className="inline-flex items-center rounded-full border border-[#FBCFE8] bg-white px-3 py-1.5 text-xs font-bold text-[#9D174D] tabular-nums"
          >
            Đã chọn {draftSelected.length}/{MAX_SELECTED_BADGES} huy hiệu
          </span>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            aria-busy={saving || undefined}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#BE185D] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <span>{saving ? 'Đang lưu...' : 'Lưu huy hiệu nổi bật'}</span>
          </button>
        </div>
      </div>

      {saveError && (
        <div role="alert" data-motion-status="" className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900">
          <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {savedNotice && (
        <div role="status" aria-live="polite" data-motion-status="" className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-800">
          <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* 10 Learning Groups + Founder */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {orderedGroups.map((group, groupIndex) => {
          const meta = BADGE_GROUP_META[group.code];
          const { tier, tierLabel, latestAchieved, nextMilestone } = resolveGroupTier(group);
          const selectableId = group.supported && latestAchieved?.achievementId ? latestAchieved.achievementId : null;
          const isSelected = selectableId !== null && draftSelected.includes(selectableId);
          const selectionLimitReached =
            !isSelected && draftSelected.length >= MAX_SELECTED_BADGES;

          let statusLabel = 'Chưa đạt';
          let statusClass = 'border-slate-200 bg-slate-50 text-slate-700';
          if (!group.supported) {
            statusLabel = 'Chưa hỗ trợ';
            statusClass = 'border-slate-300 bg-slate-100 text-slate-700';
          } else if (group.pending) {
            statusLabel = 'Đang xác nhận';
            statusClass = 'border-amber-200 bg-amber-50 text-amber-800';
          } else if (latestAchieved) {
            statusLabel = 'Đã đạt';
            statusClass = 'border-emerald-200 bg-emerald-50 text-emerald-800';
          }

          return (
            <article
              key={group.code}
              data-badge-group={group.code}
              style={{ '--i': groupIndex } as React.CSSProperties}
              data-motion-reveal=""
              aria-label={`${meta.name} — ${tierLabel} — ${statusLabel}`}
              className={`gm-rise group rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 motion-safe:transition-[border-color,background-color] motion-safe:duration-200 motion-reduce:transition-none ${
                isSelected
                  ? 'border-[#DB2777] bg-[#FFF7FA]'
                  : 'border-[#F3C6DB] bg-white'
              } ${group.supported && !latestAchieved ? 'bg-[#FFFCFD]' : ''}`}
            >
              <div className="flex items-start gap-3.5">
                <MedalEmblem
                  tier={tier}
                  Icon={meta.icon}
                  supported={group.supported}
                />

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <h3 className="text-sm sm:text-base font-bold text-gray-900">
                      {meta.name}
                    </h3>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusClass}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold text-[#9D174D]">
                      {tierLabel}
                    </p>
                    {group.supported && group.milestones.length > 1 && (
                      <span aria-hidden="true" className="flex items-center gap-1">
                        {group.milestones.map((m) => (
                          <span
                            key={`${group.code}-pip-${m.value}`}
                            className={`h-1.5 w-4 rounded-full ${m.achievedAt ? 'bg-[#DB2777]' : 'bg-[#F8D7E6]'}`}
                          />
                        ))}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-gray-600 leading-relaxed">
                    {meta.conditionText}
                  </p>
                  {meta.note && (
                    <p className="text-[11px] text-gray-500">{meta.note}</p>
                  )}
                </div>
              </div>

              {/* Progress / Unsupported / Achieved Dates */}
              <div className="space-y-2 pt-1 border-t border-[#F3C6DB]/80">
                {!group.supported ? (
                  <p className="text-xs text-slate-700">
                    Chưa hỗ trợ xác thực cho luồng học này nên chưa ghi nhận tiến độ.
                  </p>
                ) : (
                  <>
                    {nextMilestone && group.progress !== null && !meta.isFounder && (
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2 text-xs text-gray-600 tabular-nums">
                          <span>Tiến độ tới mốc kế ({nextMilestone.value} {meta.unit})</span>
                          <strong className="text-gray-900">
                            {group.progress}/{nextMilestone.value}
                          </strong>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`Tiến độ ${meta.name}: ${group.progress}/${nextMilestone.value}`}
                          aria-valuenow={Math.min(group.progress, nextMilestone.value)}
                          aria-valuemin={0}
                          aria-valuemax={nextMilestone.value}
                          className="h-2 w-full overflow-hidden rounded-full bg-[#F8D7E6]"
                        >
                          <div
                            className="h-full w-full origin-left rounded-full bg-[#DB2777] motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                            style={{
                              transform: `scaleX(${
                                nextMilestone.value > 0
                                  ? Math.min(1, Math.max(0, group.progress / nextMilestone.value))
                                  : 0
                              })`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Milestone achieved dates */}
                    {group.milestones.some((m) => m.achievedAt) && (
                      <div className="flex flex-wrap gap-1.5">
                        {group.milestones
                          .filter((m) => m.achievedAt)
                          .map((m) => (
                            <span
                              key={`${group.code}-${m.value}`}
                              className="inline-flex items-center rounded-lg border border-[#F3C6DB] bg-[#FFFDFD] px-2 py-0.5 text-[11px] text-gray-700 tabular-nums"
                            >
                              {meta.isFounder
                                ? `Đạt ngày ${formatAchievedDate(m.achievedAt!)}`
                                : `Mốc ${m.value}: ${formatAchievedDate(m.achievedAt!)}`}
                            </span>
                          ))}
                      </div>
                    )}
                  </>
                )}

                {selectableId && (
                  <div className="pt-1">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      disabled={saving || selectionLimitReached}
                      onClick={() => toggleBadgeSelection(selectableId)}
                      className={`toeic-pressable min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                        isSelected
                          ? 'border-[#DB2777] bg-[#DB2777] text-white hover:bg-[#BE185D]'
                          : 'border-[#FBCFE8] bg-white text-[#9D174D] hover:bg-[#FFF1F2]'
                      }`}
                    >
                      {isSelected && <Check aria-hidden="true" className="w-3.5 h-3.5" />}
                      <span>
                        {isSelected
                          ? 'Đang trưng bày (nhấn để bỏ)'
                          : selectionLimitReached
                            ? 'Đã đủ 3/3 huy hiệu nổi bật'
                            : 'Chọn làm huy hiệu nổi bật'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default BadgeCollection;
