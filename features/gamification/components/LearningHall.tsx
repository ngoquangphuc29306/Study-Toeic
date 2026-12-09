'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  Award,
  Brain,
  CalendarCheck,
  Clock,
  Crown,
  Lock,
  Puzzle,
  RefreshCw,
  Route,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type {
  CommunityPerson,
  LearningHallData,
  LearningPublicCard,
} from '../communityTypes';

export interface LearningHallProps {
  data: LearningHallData | null;
  loading: boolean;
  error: string | null;
  onMore: () => void;
  onRetry: () => void;
  onRevoke: (id: string) => Promise<void>;
  onFilter: (group: string) => void;
  accessExpired?: boolean;
}

const JOURNEY_FILTER_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'all', label: 'Tất cả hành trình' },
  { value: 'recall', label: 'Nhớ lại' },
  { value: 'repair', label: 'Gỡ nút thắt' },
  { value: 'weekly_goals', label: 'Giữ lời' },
  { value: 'streak_rhythm', label: 'Nhịp học' },
  { value: 'level_journey', label: 'Tích lũy' },
];

const GROUP_LABELS: Record<string, string> = {
  xp: 'Tích lũy XP',
  time: 'Thời gian học chủ động',
  regularity: 'Học đều đặn',
  recall: 'Nhớ lại sau khoảng nghỉ',
  repair: 'Gỡ từng nút thắt',
  weekly_goals: 'Giữ lời với mình',
  streak_rhythm: 'Nhịp học riêng',
  level_journey: 'Hành trình tích lũy',
  active_time: 'Thời gian vun đắp',
  words: 'Từng từ một',
  synonyms: 'Kết nối nghĩa',
  games: 'Chơi để luyện',
  toeic: 'Từng câu TOEIC',
  founder: 'Người đồng hành đầu tiên',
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

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(parsed);
  } catch {
    return iso;
  }
}

function getPeriodLabel(period: LearningPublicCard['period']): string | null {
  switch (period) {
    case 'week':
      return 'Kỳ tuần đã chốt';
    case 'month':
      return 'Kỳ tháng đã chốt';
    case 'all':
      return 'Toàn thời gian';
    default:
      return null;
  }
}

function getGroupIcon(group: string) {
  switch (group) {
    case 'recall':
      return Brain;
    case 'repair':
      return Puzzle;
    case 'weekly_goals':
      return Target;
    case 'streak_rhythm':
      return CalendarCheck;
    case 'level_journey':
      return Route;
    default:
      return Sparkles;
  }
}

function getRecordStateMeta(recordState: LearningPublicCard['recordState']) {
  if (recordState === 'current') {
    return {
      label: 'Đang giữ kỷ lục',
      badgeClass: 'border-sky-300 bg-sky-100 text-sky-950',
      cardClass: 'border-sky-300 bg-white ring-1 ring-sky-200/70',
      groupClass: 'text-sky-800',
      valueClass: 'text-sky-950',
      Icon: Award,
    };
  }
  if (recordState === 'past') {
    return {
      label: 'Từng giữ kỷ lục',
      badgeClass: 'border-slate-300 bg-slate-100 text-slate-700',
      cardClass: 'border-slate-200 bg-slate-50/80',
      groupClass: 'text-slate-700',
      valueClass: 'text-slate-800',
      Icon: Clock,
    };
  }
  return null;
}

function HallAvatar({ person }: { person: CommunityPerson }) {
  const [imgError, setImgError] = useState(false);
  const hasAvatar = Boolean(person.avatarUrl && person.avatarUrl.trim().length > 0 && !imgError);

  if (hasAvatar) {
    return (
      <img
        src={person.avatarUrl!}
        alt={`Ảnh đại diện của ${person.displayName}`}
        onError={() => setImgError(true)}
        className="h-10 w-10 shrink-0 rounded-full border border-[#FCE7F3] object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FBCFE8] bg-[#FFF1F2] text-xs font-semibold text-[#9D174D]"
    >
      {getInitials(person.displayName)}
    </span>
  );
}

export function LearningHall({
  data,
  loading,
  error,
  onMore,
  onRetry,
  onRevoke,
  onFilter,
  accessExpired = false,
}: LearningHallProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  const [selectedGroup, setSelectedGroup] = useState<string>('all');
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
        { opacity: 0, y: motionTokens.distance.medium },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.normal,
          ease: motionTokens.ease.standard,
          stagger: 0.05,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const handleFilterClick = (group: string) => {
    setSelectedGroup(group);
    onFilter(group);
  };

  const handleRevoke = async (id: string) => {
    setRevokeError(null);
    setRevokingId(id);
    try {
      await onRevoke(id);
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : 'Chưa thể gỡ thẻ vinh danh lúc này. Vui lòng thử lại.';
      setRevokeError(message);
    } finally {
      setRevokingId(null);
    }
  };

  const isHiddenByState = accessExpired || Boolean(error) || (loading && !data);

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="soft-card p-5 sm:p-6 space-y-6 text-[#4A4A4A]"
    >
      {/* Header */}
      <div data-motion-reveal className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#BE185D]">
              <Award className="h-4 w-4 text-[#EC4899]" aria-hidden={true} />
              <span>Ghi nhận bình đẳng</span>
            </div>
            <h2 id={headingId} className="text-xl sm:text-2xl font-bold text-[#1F2937]">
              Đại sảnh vinh danh
            </h2>
            <p className="text-sm text-[#4B5563]">
              Vinh danh người dẫn đầu kỳ tuần/tháng đã chốt và các hành trình học tập bền bỉ có sự
              đồng ý công khai. Không vinh danh theo ngày và không thi đếm số lần vinh danh.
            </p>
          </div>
          {data && !isHiddenByState && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FCE7F3] bg-[#FFF9FA] px-3 py-1.5 text-xs font-medium text-[#4B5563] tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden={true} />
              Dữ liệu tại {formatDateTime(data.asOf)}
            </span>
          )}
        </div>
      </div>

      {/* Revoke inline error */}
      {revokeError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden={true} />
          <span>{revokeError}</span>
        </div>
      )}

      {/* Fail-closed states */}
      {accessExpired ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#FBCFE8] bg-[#FFF1F2] p-6 text-center space-y-3"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#BE185D] border border-[#FCE7F3]">
            <Lock className="h-6 w-6" aria-hidden={true} />
          </div>
          <h3 className="text-base font-semibold text-[#1F2937]">
            Phiên truy cập Đại sảnh đã hết hạn
          </h3>
          <p className="mx-auto max-w-md text-sm text-[#4B5563]">
            Các thẻ vinh danh tạm ẩn để đảm bảo quyền riêng tư. Vui lòng tải lại để tiếp tục xem.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#EC4899] px-4 py-2 text-sm font-semibold text-white hover:bg-[#DB2777] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden={true} />
            Tải lại
          </button>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-700 mt-0.5" aria-hidden={true} />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-rose-900">
                Chưa thể tải Đại sảnh vinh danh
              </p>
              <p className="text-sm text-rose-800">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-900 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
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
          className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FA] p-6 space-y-4"
        >
          <p className="text-sm font-medium text-[#4B5563]">Đang tải Đại sảnh vinh danh...</p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-hidden="true">
            <div className="h-40 rounded-2xl bg-[#FCE7F3]/50" />
            <div className="h-40 rounded-2xl bg-[#FCE7F3]/50" />
          </div>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* EQUAL VISUAL WEIGHT: Leaders & Journeys */}
          <div
            data-motion-reveal
            className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch"
          >
            {/* Section A: Periodic Leaders */}
            <div
              data-hall-section="leaders"
              className="flex flex-col rounded-2xl border border-[#FBCFE8] bg-[#FFF9FA] p-5 space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#1F2937] flex items-center gap-2">
                  <Crown className="h-5 w-5 text-[#EC4899]" aria-hidden={true} />
                  Dẫn đầu kỳ đã chốt
                </h3>
                <p className="text-xs text-[#4B5563]">
                  Ghi nhận mọi người đồng hạng nhất của kỳ tuần và kỳ tháng sau đối soát.
                </p>
              </div>

              {data.leaders.length === 0 ? (
                <div className="flex-1 rounded-xl border border-dashed border-[#FBCFE8] bg-white p-5 text-center text-sm text-[#4B5563]">
                  Chưa có người dẫn đầu nào được công bố cho kỳ đã chốt.
                </div>
              ) : (
                <ul className="space-y-3 flex-1">
                  {data.leaders.map((card) => {
                    const periodBadge = getPeriodLabel(card.period);
                    return (
                      <li
                        key={card.id}
                        className="rounded-xl border border-[#FCE7F3] bg-white p-4 space-y-2.5 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <HallAvatar person={card.person} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-[#1F2937]">
                                {card.person.displayName}
                              </p>
                              <p className="text-xs text-[#6B7280] tabular-nums">
                                Lv.{card.person.level}
                              </p>
                            </div>
                          </div>
                          {periodBadge && (
                            <span className="shrink-0 rounded-full bg-[#FCE7F3] px-2.5 py-1 text-xs font-semibold text-[#9D174D]">
                              {periodBadge}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
                          <span className="font-medium text-[#374151]">
                            {GROUP_LABELS[card.group] ?? card.group}
                          </span>
                          {card.value !== null && (
                            <span className="font-bold text-[#BE185D] tabular-nums">
                              {card.value.toLocaleString('vi-VN')} {card.unit}
                            </span>
                          )}
                        </div>

                        {card.isMine && (
                          <div className="pt-1 flex justify-end">
                            <button
                              type="button"
                              disabled={revokingId === card.id}
                              onClick={() => handleRevoke(card.id)}
                              className="toeic-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                              {revokingId === card.id ? 'Đang gỡ...' : 'Gỡ khỏi Đại sảnh'}
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Section B: Learning Journeys */}
            <div
              data-hall-section="journeys"
              className="flex flex-col rounded-2xl border border-[#FBCFE8] bg-[#FFF9FA] p-5 space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#1F2937] flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#EC4899]" aria-hidden={true} />
                  Hành trình bền bỉ
                </h3>
                <p className="text-xs text-[#4B5563]">
                  Tôn vinh các mốc Nhớ lại, Gỡ nút thắt, Giữ lời, Nhịp học và Tích lũy — độc lập với
                  bảng xếp hạng.
                </p>
              </div>

              <div
                role="group"
                aria-label="Lọc nhóm hành trình"
                className="flex flex-wrap gap-1.5"
              >
                {JOURNEY_FILTER_OPTIONS.map((opt) => {
                  const active = selectedGroup === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleFilterClick(opt.value)}
                      className={`toeic-pressable inline-flex min-h-[44px] items-center rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2 ${
                        active
                          ? 'bg-[#EC4899] text-white'
                          : 'border border-[#FCE7F3] bg-white text-[#4B5563] hover:border-[#F472B6] hover:bg-[#FFF1F2]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {data.journeys.length === 0 ? (
                <div className="flex-1 rounded-xl border border-dashed border-[#FBCFE8] bg-white p-5 text-center text-sm text-[#4B5563]">
                  Chưa có hành trình nào được chia sẻ trong nhóm này.
                </div>
              ) : (
                <ul className="space-y-3 flex-1">
                  {data.journeys.map((card) => {
                    const GroupIcon = getGroupIcon(card.group);
                    return (
                      <li
                        key={card.id}
                        className="rounded-xl border border-[#FCE7F3] bg-white p-4 space-y-2.5 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <HallAvatar person={card.person} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-[#1F2937]">
                                {card.person.displayName}
                              </p>
                              <p className="text-xs text-[#6B7280] tabular-nums">
                                Lv.{card.person.level}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF1F2] border border-[#FBCFE8] px-2.5 py-1 text-xs font-semibold text-[#9D174D]">
                            <GroupIcon className="h-3.5 w-3.5" aria-hidden={true} />
                            {GROUP_LABELS[card.group] ?? card.group}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
                          <span className="text-[#4B5563]">
                            {card.milestone !== null
                              ? `Hoàn thành mốc ${card.milestone.toLocaleString('vi-VN')} ${card.unit}`
                              : `Đã ghi nhận ${card.value?.toLocaleString('vi-VN') ?? ''} ${card.unit}`}
                          </span>
                          <span className="text-xs text-[#6B7280] tabular-nums">
                            {formatDateTime(card.achievedAt)}
                          </span>
                        </div>

                        {card.isMine && (
                          <div className="pt-1 flex justify-end">
                            <button
                              type="button"
                              disabled={revokingId === card.id}
                              onClick={() => handleRevoke(card.id)}
                              className="toeic-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                              {revokingId === card.id ? 'Đang gỡ...' : 'Gỡ khỏi Đại sảnh'}
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* DISTINCT SECTION: Confirmed All-Time Records */}
          <div
            data-motion-reveal
            data-hall-section="records"
            className="rounded-2xl border-2 border-sky-200 bg-gradient-to-r from-sky-50/80 via-white to-[#FFF9FA] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-sky-950 flex items-center gap-2">
                  <Award className="h-5 w-5 text-sky-700" aria-hidden={true} />
                  Kỷ lục có căn cứ (Toàn thời gian)
                </h3>
                <p className="text-xs text-sky-900">
                  Các mốc kỷ lục đã được đối soát sau 24 giờ cho tổng XP, thời gian học xác thực và
                  chuỗi dài nhất.
                </p>
              </div>
              <span className="rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-semibold text-sky-900">
                Mục kỷ lục riêng biệt
              </span>
            </div>

            {data.records.length === 0 ? (
              <div className="rounded-xl border border-dashed border-sky-200 bg-white p-5 text-center text-sm text-[#4B5563]">
                Chưa có kỷ lục nào đủ điều kiện xác nhận để công bố.
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {data.records.map((record) => {
                  const stateMeta = getRecordStateMeta(record.recordState);
                  const StateIcon = stateMeta?.Icon ?? null;
                  return (
                    <li
                      key={record.id}
                      data-record-state={record.recordState}
                      className={`rounded-xl border p-4 space-y-2.5 ${
                        stateMeta?.cardClass ?? 'border-sky-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p
                          className={`text-xs font-bold uppercase tracking-wide ${
                            stateMeta?.groupClass ?? 'text-sky-800'
                          }`}
                        >
                          {GROUP_LABELS[record.group] ?? record.group}
                        </p>
                        {stateMeta && StateIcon && (
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stateMeta.badgeClass}`}
                          >
                            <StateIcon className="h-3.5 w-3.5" aria-hidden={true} />
                            {stateMeta.label}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 min-w-0">
                        <HallAvatar person={record.person} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#1F2937]">
                            {record.person.displayName}
                          </p>
                          <p className="text-xs text-[#6B7280] tabular-nums">
                            Lv.{record.person.level}
                          </p>
                        </div>
                      </div>
                      {record.value !== null && (
                        <p
                          className={`text-lg font-bold tabular-nums ${
                            stateMeta?.valueClass ?? 'text-sky-950'
                          }`}
                        >
                          {record.value.toLocaleString('vi-VN')} {record.unit}
                        </p>
                      )}
                      {record.isMine && (
                        <button
                          type="button"
                          disabled={revokingId === record.id}
                          onClick={() => handleRevoke(record.id)}
                          className="toeic-pressable inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                          {revokingId === record.id ? 'Đang gỡ...' : 'Gỡ khỏi Đại sảnh'}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {data.nextCursor !== null && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={onMore}
                className="toeic-pressable inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#FBCFE8] bg-white px-5 py-2.5 text-sm font-semibold text-[#9D174D] hover:bg-[#FFF1F2] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
              >
                {loading ? 'Đang tải thêm...' : 'Xem thêm'}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
