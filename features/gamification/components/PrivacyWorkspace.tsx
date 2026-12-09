'use client';

import React, { useEffect, useId, useMemo, useRef } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  ExternalLink,
  History,
  Info,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  Trash2,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import {
  LearningPrivacySettings,
  type LearningPrivacyPatch,
  type LearningPrivacyValue,
} from './LearningPrivacySettings';

export interface PrivacyAdjustmentHistoryItem {
  id: string;
  objectKind: string;
  objectId: string;
  createdAt: string;
  reason: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

export interface PrivacyWorkspaceProps {
  privacy: LearningPrivacyValue | null;
  loading: boolean;
  error: string | null;
  history: readonly PrivacyAdjustmentHistoryItem[] | null;
  historyError: string | null;
  onSave: (patch: LearningPrivacyPatch, expectedVersion: number) => Promise<void>;
  onReload: () => void;
  onBack: () => void;
  accessExpired: boolean;
  supportEmail: string | null;
}

interface TotalMetricDefinition {
  readonly id: string;
  readonly keys: readonly string[];
  readonly label: string;
  readonly format: (value: number) => string;
}

interface TotalMetricComparison {
  readonly id: string;
  readonly label: string;
  readonly beforeText: string;
  readonly afterText: string;
  readonly changed: boolean;
}

function formatDurationMinutes(activeMs: number): string {
  const safeMs = Number.isFinite(activeMs) && activeMs > 0 ? activeMs : 0;
  const totalMinutes = Math.floor(safeMs / 60000);
  if (totalMinutes < 60) {
    return `${totalMinutes} phút`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  return remMinutes > 0 ? `${hours}g ${remMinutes}p` : `${hours} giờ`;
}

function formatMinutesValue(minutes: number): string {
  const safeMinutes = Number.isFinite(minutes) && minutes > 0 ? Math.floor(minutes) : 0;
  if (safeMinutes < 60) {
    return `${safeMinutes} phút`;
  }
  const hours = Math.floor(safeMinutes / 60);
  const remMinutes = safeMinutes % 60;
  return remMinutes > 0 ? `${hours}g ${remMinutes}p` : `${hours} giờ`;
}

// Strict allowlist of meaningful numeric totals so raw private source content or actor identity can never leak
const ALLOWED_TOTAL_METRICS: readonly TotalMetricDefinition[] = [
  {
    id: 'totalXp',
    keys: ['totalXp', 'total_xp', 'xp'],
    label: 'Tổng XP',
    format: (v) => `${Math.round(v).toLocaleString('vi-VN')} XP`,
  },
  {
    id: 'level',
    keys: ['level'],
    label: 'Cấp độ',
    format: (v) => `Lv.${Math.floor(v)}`,
  },
  {
    id: 'learningDays',
    keys: ['learningDays', 'learning_days'],
    label: 'Ngày học',
    format: (v) => `${Math.floor(v)} ngày`,
  },
  {
    id: 'activeMs',
    keys: ['activeMs', 'active_ms'],
    label: 'Thời gian học',
    format: (v) => formatDurationMinutes(v),
  },
  {
    id: 'activeMinutes',
    keys: ['activeMinutes', 'active_minutes'],
    label: 'Thời gian học',
    format: (v) => formatMinutesValue(v),
  },
  {
    id: 'streakDays',
    keys: ['streakDays', 'streak_days', 'streak'],
    label: 'Chuỗi ngày',
    format: (v) => `${Math.floor(v)} ngày`,
  },
  {
    id: 'freezeCount',
    keys: ['freezeCount', 'freeze_count'],
    label: 'Ngày đóng băng',
    format: (v) => `${Math.floor(v)} ngày`,
  },
  {
    id: 'badgeCount',
    keys: ['badgeCount', 'badge_count', 'badges'],
    label: 'Huy hiệu',
    format: (v) => `${Math.floor(v)}`,
  },
];

function readFiniteNumber(
  record: Record<string, unknown> | null | undefined,
  keys: readonly string[],
): number | null {
  if (!record || typeof record !== 'object') return null;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      const candidate = record[key];
      if (typeof candidate === 'number' && Number.isFinite(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

function extractBeforeAfterTotals(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): TotalMetricComparison[] {
  const results: TotalMetricComparison[] = [];
  let hasActiveDuration = false;

  for (const metric of ALLOWED_TOTAL_METRICS) {
    if (metric.id === 'activeMinutes' && hasActiveDuration) continue;
    const beforeVal = readFiniteNumber(before, metric.keys);
    const afterVal = readFiniteNumber(after, metric.keys);
    if (beforeVal === null && afterVal === null) continue;

    if (metric.id === 'activeMs') {
      hasActiveDuration = true;
    }

    results.push({
      id: metric.id,
      label: metric.label,
      beforeText: beforeVal === null ? '—' : metric.format(beforeVal),
      afterText: afterVal === null ? '—' : metric.format(afterVal),
      changed: beforeVal !== afterVal,
    });
  }

  return results;
}

function formatAdjustmentTimestamp(iso: string): string {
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

function formatObjectKindLabel(objectKind: string): string {
  const normalized = objectKind.trim().toLowerCase();
  if (normalized === 'receipt') return 'Biên nhận học tập';
  if (normalized === 'time') return 'Thời gian học tập';
  return 'Nguồn thành tích';
}

function formatNeutralReason(reason: string): string {
  const cleaned = reason.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return 'Hiệu chỉnh tổng thành tích từ dữ liệu nguồn.';
  }
  if (cleaned.length <= 160) {
    return cleaned;
  }
  return `${cleaned.slice(0, 157).trimEnd()}...`;
}

function normalizeSupportEmail(email: string | null): string | null {
  if (typeof email !== 'string') return null;
  const trimmed = email.trim();
  if (!trimmed) return null;
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(trimmed)) return null;
  return trimmed;
}

function buildMailtoHref(email: string, subject: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

function buildGmailHref(email: string, subject: string): string {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}`;
}

export function PrivacyWorkspace({
  privacy,
  loading,
  error,
  history,
  historyError,
  onSave,
  onReload,
  onBack,
  accessExpired,
  supportEmail,
}: PrivacyWorkspaceProps) {
  const workspaceHeadingId = useId();
  const expiredHeadingId = useId();
  const historyHeadingId = useId();
  const supportHeadingId = useId();

  const containerRef = useRef<HTMLDivElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  const configuredSupportEmail = useMemo(
    () => normalizeSupportEmail(supportEmail),
    [supportEmail],
  );

  // Restrained one-time entrance reveal respecting reduced motion
  useEffect(() => {
    if (accessExpired || hasRevealedRef.current || !containerRef.current) return;
    hasRevealedRef.current = true;

    const ctx = gsap.context(() => {
      const blocks = containerRef.current?.querySelectorAll<HTMLElement>(
        '[data-privacy-reveal]',
      );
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
          stagger: 0.04,
          clearProps: 'opacity,transform',
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, [accessExpired, prefersReducedMotion]);

  // Auth / access expired: hide ALL previous privacy settings, history, errors, and support data
  if (accessExpired) {
    return (
      <section
        aria-labelledby={expiredHeadingId}
        data-workspace-state="access-expired"
        className="mx-auto max-w-2xl rounded-2xl border border-[#FBCFE8] bg-[#FFF8FB] p-6 sm:p-8 text-left space-y-5"
      >
        <div role="status" aria-live="polite" className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] border border-[#FBCFE8] text-[#BE185D]">
            <Lock aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="space-y-1.5">
            <h1
              id={expiredHeadingId}
              className="text-lg sm:text-xl font-black tracking-tight text-gray-900"
            >
              Phiên truy cập quyền riêng tư đã hết hạn
            </h1>
            <p className="text-sm text-gray-700 leading-relaxed">
              Tài khoản của bạn cần xác thực lại trước khi xem cài đặt quyền riêng tư hoặc lịch sử hiệu chỉnh. Toàn bộ dữ liệu trước đó đã được ẩn.
            </p>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={onBack}
            className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#BE185D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Quay lại</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <div
      ref={containerRef}
      data-workspace-state="active"
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="mx-auto max-w-5xl space-y-5 text-left"
    >
      {/* Workspace Header with Back Navigation */}
      <header
        data-privacy-reveal=""
        className="relative overflow-hidden rounded-2xl border border-[#FBCFE8] bg-[#FFF8FB] p-5 sm:p-6 space-y-4"
      >

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#FBCFE8] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#9D174D] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Quay lại</span>
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-white px-3 py-1 text-xs font-semibold text-[#9D174D]">
            <Lock aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Không gian riêng tư · Chỉ mình bạn thấy</span>
          </span>
        </div>

        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] border border-[#F3C6DB] text-[#BE185D]">
            <Shield aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h1
              id={workspaceHeadingId}
              className="text-xl sm:text-2xl font-black tracking-tight text-gray-900"
            >
              Không gian quyền riêng tư học tập
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-2xl">
              Quản lý các tùy chọn chia sẻ công khai độc lập, theo dõi lịch sử hiệu chỉnh tổng thành tích và truy cập kênh hỗ trợ khi cần.
            </p>
          </div>
        </div>
      </header>

      {/* 1. Composed LearningPrivacySettings */}
      <div data-privacy-reveal="">
        <LearningPrivacySettings
          value={privacy}
          loading={loading}
          error={error}
          onSave={onSave}
          onReload={onReload}
        />
      </div>

      {/* 2. Private Adjustment History (Independent of Privacy Settings Error) */}
      <section
        data-privacy-reveal=""
        aria-labelledby={historyHeadingId}
        data-section="private-adjustment-history"
        className="rounded-2xl border border-[#F3C6DB] bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#BE185D]">
              <History aria-hidden="true" className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={historyHeadingId} className="text-lg font-bold text-gray-900">
                  Lịch sử hiệu chỉnh thành tích
                </h2>
                {history !== null && (
                  <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-bold text-[#9D174D] tabular-nums">
                    {history.length}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-600 leading-relaxed max-w-2xl">
                Hiển thị tóm tắt lý do, thời điểm và tổng chỉ số trước–sau cho các lần hiệu chỉnh thành tích của bạn. Chỉ xem, không chỉnh sửa trực tiếp và không lưu nội dung học riêng tư nguyên văn.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-[#FBCFE8] bg-[#FFF7FA] px-2.5 py-1 text-[11px] font-semibold text-[#9D174D]">
            <Lock aria-hidden="true" className="h-3 w-3" />
            <span>Riêng tư</span>
          </span>
        </div>

        {/* Independent history error alert */}
        {historyError && (
          <div
            role="alert"
            data-history-error=""
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-rose-700" />
              <div className="space-y-1">
                <p className="font-bold">Không thể tải lịch sử hiệu chỉnh</p>
                <p>{historyError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onReload}
              disabled={loading}
              className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-900 hover:bg-rose-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Tải lại</span>
            </button>
          </div>
        )}

        {/* Loading skeleton when history is not yet loaded */}
        {loading && history === null && !historyError && (
          <div
            role="status"
            aria-live="polite"
            aria-busy="true"
            className="space-y-2.5"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-[#FFF7FA] px-3 py-1 text-xs font-semibold text-[#BE185D]">
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 motion-safe:animate-spin" />
              <span>Đang tải lịch sử hiệu chỉnh...</span>
            </span>
            <div aria-hidden="true" className="space-y-2.5">
              <div className="h-20 rounded-2xl border border-[#F3C6DB] bg-[#FFF9FA]" />
              <div className="h-20 rounded-2xl border border-[#F3C6DB] bg-[#FFF9FA]" />
            </div>
          </div>
        )}

        {/* Unloaded state (history is null, not loading, no error) */}
        {!loading && history === null && !historyError && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-dashed border-[#FBCFE8] bg-[#FFF9FA] p-4 text-xs text-gray-700">
            <div className="flex items-start gap-2.5">
              <Info aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-[#BE185D]" />
              <p>Chưa tải được dữ liệu lịch sử hiệu chỉnh. Bạn có thể tải lại để đồng bộ.</p>
            </div>
            <button
              type="button"
              onClick={onReload}
              className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F9A8D4] bg-white px-4 py-2 text-xs font-bold text-[#9D174D] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Tải lại</span>
            </button>
          </div>
        )}

        {/* Explicit empty state */}
        {history !== null && history.length === 0 && (
          <div
            data-history-empty=""
            className="rounded-2xl border border-dashed border-[#FBCFE8] bg-[#FFF9FA] p-5 text-center space-y-1.5"
          >
            <p className="text-sm font-bold text-gray-900">
              Chưa có bản ghi hiệu chỉnh nào
            </p>
            <p className="text-xs text-gray-600 leading-relaxed max-w-md mx-auto">
              Tài khoản của bạn chưa ghi nhận lần hiệu chỉnh tổng thành tích nào. Khi có thay đổi đối soát, tóm tắt trước–sau sẽ xuất hiện tại đây.
            </p>
          </div>
        )}

        {/* Populated read-only adjustment history list */}
        {history !== null && history.length > 0 && (
          <ol aria-label="Danh sách lịch sử hiệu chỉnh thành tích" className="space-y-3">
            {history.map((item) => {
              const totals = extractBeforeAfterTotals(item.before, item.after);
              const kindLabel = formatObjectKindLabel(item.objectKind);
              const shortReason = formatNeutralReason(item.reason);
              const formattedDate = formatAdjustmentTimestamp(item.createdAt);

              return (
                <li
                  key={item.id}
                  data-adjustment-id={item.id}
                  className="rounded-2xl border border-[#F3C6DB] bg-[#FFFDFD] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <span className="inline-flex items-center rounded-full border border-[#FBCFE8] bg-[#FFF7FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#9D174D]">
                        {kindLabel}
                      </span>
                      <p className="text-sm font-semibold text-gray-900 leading-relaxed">
                        {shortReason}
                      </p>
                    </div>

                    <time
                      dateTime={item.createdAt}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#F3C6DB] bg-white px-2.5 py-1 text-xs font-medium text-gray-700 tabular-nums shrink-0"
                    >
                      <Clock aria-hidden="true" className="h-3.5 w-3.5 text-gray-500" />
                      <span>{formattedDate}</span>
                    </time>
                  </div>

                  {totals.length === 0 ? (
                    <p className="text-xs text-gray-500 border-t border-[#F3C6DB]/80 pt-2.5">
                      Không có thay đổi tổng chỉ số hiển thị.
                    </p>
                  ) : (
                    <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 border-t border-[#F3C6DB]/80 pt-3">
                      {totals.map((metric) => (
                        <div
                          key={metric.id}
                          className={`rounded-xl border px-3 py-2 text-xs ${
                            metric.changed
                              ? 'border-[#FBCFE8] bg-[#FFF7FA]'
                              : 'border-slate-200/80 bg-slate-50/70'
                          }`}
                        >
                          <dt className="text-[11px] font-semibold text-gray-600">
                            {metric.label}
                          </dt>
                          <dd className="mt-0.5 flex items-center gap-1.5 font-bold text-gray-900 tabular-nums">
                            <span className="text-gray-600 font-semibold">
                              {metric.beforeText}
                            </span>
                            <ArrowRight
                              aria-hidden="true"
                              className="h-3.5 w-3.5 shrink-0 text-[#BE185D]"
                            />
                            <span className={metric.changed ? 'text-[#9D174D]' : 'text-gray-900'}>
                              {metric.afterText}
                            </span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* 3. Support email compose links; sending remains the user's action. */}
      <section
        data-privacy-reveal=""
        aria-labelledby={supportHeadingId}
        data-section="privacy-support"
        className="rounded-2xl border border-[#F3C6DB] bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#BE185D]">
            <Mail aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h2 id={supportHeadingId} className="text-lg font-bold text-gray-900">
              Hỗ trợ báo cáo & yêu cầu xóa tài khoản
            </h2>
            <p className="text-xs text-gray-600 leading-relaxed max-w-2xl">
              Liên hệ qua email khi bạn cần báo cáo vấn đề dữ liệu học tập hoặc gửi yêu cầu xóa tài khoản.
            </p>
          </div>
        </div>

        {configuredSupportEmail ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2.5">
              <a
                href={buildGmailHref(
                  configuredSupportEmail,
                  'Báo cáo sự cố / Phản ánh dữ liệu học tập',
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#FBCFE8] bg-[#FFF7FA] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#9D174D] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2"
              >
                <Mail aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>Soạn báo cáo bằng Gmail (tab mới)</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </a>

              <a
                href={buildGmailHref(
                  configuredSupportEmail,
                  'Yêu cầu xóa tài khoản và dữ liệu cá nhân',
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-rose-900 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>Yêu cầu xóa tài khoản qua Gmail (tab mới)</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </a>
            </div>

            <div className="rounded-2xl border border-[#F3C6DB] bg-[#FFF9FA] p-3.5 flex items-start gap-2.5 text-xs text-gray-700 leading-relaxed">
              <Info aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-[#BE185D]" />
              <p>
                Các nút trên mở trang soạn thư Gmail trong tab mới, có thể yêu cầu đăng nhập Gmail. Bạn cũng có thể sao chép địa chỉ <span className="select-text break-all font-mono font-semibold text-[#9D174D]">{configuredSupportEmail}</span> để gửi từ dịch vụ email khác, hoặc{' '}
                <a href={buildMailtoHref(configuredSupportEmail, 'Liên hệ hỗ trợ EasyTOEIC')} className="rounded font-semibold text-[#9D174D] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]">mở ứng dụng email trên thiết bị</a>{' '}
                nếu đã cấu hình. Thao tác bấm liên kết không tự động gửi thư và hệ thống không xác nhận đã nhận yêu cầu cho đến khi bạn tự gửi email.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
            <Info aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-slate-600" />
            <div className="space-y-1">
              <p className="font-bold text-slate-900">
                Kênh email hỗ trợ chưa được cấu hình
              </p>
              <p>
                Môi trường hiện tại chưa thiết lập địa chỉ email hỗ trợ cho báo cáo sự cố hoặc yêu cầu xóa tài khoản.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default PrivacyWorkspace;
