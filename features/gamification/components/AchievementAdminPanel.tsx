'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  History,
  Info,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';

export type AdminAdjustmentObjectKind = 'receipt' | 'time';
export type AdminAdjustmentAction = 'exclude' | 'restore' | 'add';

export interface AdminAdjustmentChange {
  subjectId: string;
  objectKind: AdminAdjustmentObjectKind;
  objectId: string;
  action: AdminAdjustmentAction;
  reason: string;
}

export interface AdminAdjustmentPreview {
  token: string;
  before: unknown;
  after: unknown;
}

export interface AdminAccountSummary {
  userId: string;
  displayLabel?: string | null;
  accountVersion?: number | null;
  totalXp: number;
  level: number;
  learningDays: number;
  activeMs: number;
  freezeCount?: number | null;
  asOf?: string | null;
}

export interface AdminAdjustmentHistoryItem {
  id: string;
  objectKind: AdminAdjustmentObjectKind | string;
  objectId: string;
  action: AdminAdjustmentAction | string;
  reason: string;
  actorLabel?: string | null;
  createdAt: string;
  status?: string | null;
}

export interface AchievementAdminPanelProps {
  loading: boolean;
  error: string | null;
  accountSummary: AdminAccountSummary | null;
  history: readonly AdminAdjustmentHistoryItem[];
  onInspect: (userId: string) => Promise<void>;
  onPreview: (change: AdminAdjustmentChange) => Promise<AdminAdjustmentPreview>;
  onApply: (previewToken: string) => Promise<void>;
}

function serializeChangeKey(change: AdminAdjustmentChange): string {
  return JSON.stringify([
    change.subjectId.trim(),
    change.objectKind,
    change.objectId.trim(),
    change.action,
    change.reason.trim(),
  ]);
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

function formatTimestamp(iso: string): string {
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

function safeFormatUnknown(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '[Không thể hiển thị dữ liệu]';
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isConflictError(err: unknown): boolean {
  if (err && typeof err === 'object') {
    const record = err as { code?: unknown; message?: unknown };
    if (record.code === 'VERSION_CONFLICT' || record.code === 'KEY_CONFLICT') {
      return true;
    }
    if (
      typeof record.message === 'string' &&
      /version_conflict|conflict|phiên bản|xung đột|hết hạn|stale/i.test(record.message)
    ) {
      return true;
    }
  }
  if (err instanceof Error) {
    return /version_conflict|conflict|phiên bản|xung đột|hết hạn|stale/i.test(err.message);
  }
  if (typeof err === 'string') {
    return /version_conflict|conflict|phiên bản|xung đột|hết hạn|stale/i.test(err);
  }
  return false;
}

function formatErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }
  if (
    err &&
    typeof err === 'object' &&
    'message' in err &&
    typeof (err as { message?: unknown }).message === 'string' &&
    (err as { message: string }).message.trim().length > 0
  ) {
    return (err as { message: string }).message;
  }
  return fallback;
}

function SnapshotBox({ title, data }: { title: string; data: unknown }) {
  if (isPlainRecord(data)) {
    const entries = Object.entries(data);
    return (
      <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-accent-text">{title}</p>
        {entries.length === 0 ? (
          <p className="text-xs text-ink-2">Không có trường thay đổi.</p>
        ) : (
          <dl className="space-y-1.5">
            {entries.map(([key, val]) => (
              <div
                key={key}
                className="flex items-start justify-between gap-3 border-b border-rose-fg/30 pb-1 last:border-b-0 last:pb-0 text-xs"
              >
                <dt className="font-mono text-[11px] text-ink-2 break-all">{key}</dt>
                <dd className="font-mono text-[11px] font-semibold text-ink text-right break-all">
                  {typeof val === 'object' && val !== null
                    ? safeFormatUnknown(val)
                    : String(val ?? '—')}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-wide text-accent-text">{title}</p>
      <pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-[11px] text-ink">
        {safeFormatUnknown(data)}
      </pre>
    </div>
  );
}

export function AchievementAdminPanel({
  loading,
  error,
  accountSummary,
  history,
  onInspect,
  onPreview,
  onApply,
}: AchievementAdminPanelProps) {
  const headingId = useId();
  const inspectHeadingId = useId();
  const inspectInputId = useId();
  const adjustHeadingId = useId();
  const subjectIdInputId = useId();
  const objectIdInputId = useId();
  const reasonInputId = useId();
  const reasonHelpId = useId();

  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  const [inspectQuery, setInspectQuery] = useState<string>(() => accountSummary?.userId ?? '');
  const [inspecting, setInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const [subjectId, setSubjectId] = useState<string>(() => accountSummary?.userId ?? '');
  const [objectKind, setObjectKind] = useState<AdminAdjustmentObjectKind>('receipt');
  const [objectId, setObjectId] = useState('');
  const [action, setAction] = useState<AdminAdjustmentAction>('exclude');
  const [reason, setReason] = useState('');

  const [preview, setPreview] = useState<AdminAdjustmentPreview | null>(null);
  const [previewedKey, setPreviewedKey] = useState<string | null>(null);
  const [previewInvalidatedNotice, setPreviewInvalidatedNotice] = useState<string | null>(null);

  const [previewing, setPreviewing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [applyNotice, setApplyNotice] = useState<string | null>(null);

  const lastAccountMetaRef = useRef<{ userId: string | null; version: number | null }>({
    userId: accountSummary?.userId ?? null,
    version: accountSummary?.accountVersion ?? null,
  });

  // Sync subjectId when inspected account changes and invalidate stale previews
  useEffect(() => {
    const nextUserId = accountSummary?.userId ?? null;
    const nextVersion = accountSummary?.accountVersion ?? null;
    const prev = lastAccountMetaRef.current;

    if (nextUserId && nextUserId !== prev.userId) {
      setSubjectId(nextUserId);
      setInspectQuery(nextUserId);
      setPreview(null);
      setPreviewedKey(null);
      setPreviewInvalidatedNotice(null);
    } else if (
      nextUserId === prev.userId &&
      nextVersion !== prev.version &&
      preview !== null
    ) {
      setPreview(null);
      setPreviewedKey(null);
      setPreviewInvalidatedNotice(
        'Phiên bản tài khoản đã thay đổi. Cần xem trước lại ảnh hưởng trước khi áp dụng.',
      );
    }

    lastAccountMetaRef.current = { userId: nextUserId, version: nextVersion };
  }, [accountSummary?.accountVersion, accountSummary?.userId, preview]);

  // Restrained one-time first-entry reveal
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
          stagger: 0.04,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  // Subtle status/alert transition
  useEffect(() => {
    if (
      (!formError && !applyNotice && !inspectError && !previewInvalidatedNotice && !error) ||
      !sectionRef.current
    ) {
      return;
    }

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
  }, [applyNotice, error, formError, inspectError, prefersReducedMotion, previewInvalidatedNotice]);

  const currentChange: AdminAdjustmentChange = {
    subjectId: subjectId.trim(),
    objectKind,
    objectId: objectId.trim(),
    action,
    reason: reason.trim(),
  };

  const currentChangeKey = serializeChangeKey(currentChange);
  const hasValidPreview =
    preview !== null &&
    typeof preview.token === 'string' &&
    preview.token.trim().length > 0 &&
    previewedKey === currentChangeKey;

  const isBusy = loading || inspecting || previewing || applying;

  const invalidatePreviewIfNeeded = (reasonText?: string) => {
    if (preview !== null || previewedKey !== null) {
      setPreview(null);
      setPreviewedKey(null);
      setPreviewInvalidatedNotice(
        reasonText ??
          'Thông tin điều chỉnh đã thay đổi — bản xem trước trước đó không còn hiệu lực. Hãy xem trước lại trước khi áp dụng.',
      );
    }
    setFormError(null);
    setApplyNotice(null);
  };

  const handleInspectSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isBusy) return;

    const trimmed = inspectQuery.trim();
    if (!trimmed) {
      setInspectError('Vui lòng nhập mã tài khoản (User ID) để tra cứu.');
      return;
    }

    setInspecting(true);
    setInspectError(null);
    setFormError(null);
    setApplyNotice(null);

    try {
      await onInspect(trimmed);
      setSubjectId(trimmed);
      invalidatePreviewIfNeeded(
        'Đã chuyển tài khoản tra cứu — cần xem trước lại trước khi áp dụng.',
      );
    } catch (err) {
      setInspectError(
        formatErrorMessage(err, 'Không thể tra cứu tài khoản. Kiểm tra quyền hoặc mã tài khoản.'),
      );
    } finally {
      setInspecting(false);
    }
  };

  const handlePreviewSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isBusy) return;

    setFormError(null);
    setApplyNotice(null);
    setPreviewInvalidatedNotice(null);

    if (!currentChange.subjectId) {
      setFormError('Cần xác định mã tài khoản mục tiêu (User ID) trước khi xem trước.');
      return;
    }
    if (currentChange.objectKind === 'time' && currentChange.action === 'add') {
      setFormError(
        'Hành động bổ sung (add) không được hỗ trợ cho đối tượng thời gian (time). Chỉ hỗ trợ add cho biên nhận (receipt) đang pending/error bị thiếu phân bổ.',
      );
      return;
    }
    if (!currentChange.objectId) {
      setFormError(
        currentChange.action === 'add'
          ? 'Bắt buộc nhập mã biên nhận nguồn (Source Receipt ID) hiện có ở trạng thái pending/error.'
          : 'Bắt buộc nhập mã nguồn (Receipt ID hoặc Time Segment ID).',
      );
      return;
    }
    if (!currentChange.reason) {
      setFormError('Bắt buộc nhập lý do điều chỉnh để lưu vết kiểm toán.');
      return;
    }

    setPreviewing(true);
    try {
      const result = await onPreview(currentChange);
      if (!result || typeof result.token !== 'string' || result.token.trim().length === 0) {
        setPreview(null);
        setPreviewedKey(null);
        setFormError('Máy chủ không trả về mã xem trước hợp lệ. Chưa thể áp dụng điều chỉnh.');
        return;
      }
      setPreview(result);
      setPreviewedKey(currentChangeKey);
    } catch (err) {
      setPreview(null);
      setPreviewedKey(null);
      setFormError(
        formatErrorMessage(
          err,
          'Không thể tạo bản xem trước ảnh hưởng. Vui lòng kiểm tra mã nguồn và thử lại.',
        ),
      );
    } finally {
      setPreviewing(false);
    }
  };

  const handleApplyClick = async () => {
    if (isBusy || !hasValidPreview || !preview) return;

    setApplying(true);
    setFormError(null);
    setApplyNotice(null);
    setPreviewInvalidatedNotice(null);

    try {
      await onApply(preview.token);
      setPreview(null);
      setPreviewedKey(null);
      setObjectId('');
      setReason('');
      setApplyNotice('Đã áp dụng điều chỉnh nguồn và ghi nhận đầy đủ lịch sử kiểm toán.');
    } catch (err) {
      const conflict = isConflictError(err);
      // Invalidate preview on conflict/failure so admin must re-preview before retrying
      setPreview(null);
      setPreviewedKey(null);
      setPreviewInvalidatedNotice(
        conflict
          ? 'Xung đột phiên bản sau khi xem trước — bản xem trước đã bị hủy. Vui lòng xem trước lại trước khi áp dụng.'
          : 'Bản xem trước hiện tại đã bị hủy sau lỗi áp dụng. Vui lòng xem trước lại trước khi thử lại.',
      );
      setFormError(
        conflict
          ? 'Dữ liệu tài khoản đã thay đổi từ lúc xem trước. Hãy nhấn "Xem trước ảnh hưởng" để lấy bản xem trước mới.'
          : formatErrorMessage(err, 'Không thể áp dụng điều chỉnh lúc này.'),
      );
    } finally {
      setApplying(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="space-y-5"
    >
      {/* Header & Governance Banner */}
      <div
        data-motion-reveal=""
        className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-tint text-accent-text">
              <ShieldCheck aria-hidden="true" className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={headingId} className="text-lg font-bold text-ink">
                  Quản trị thành tích theo nguồn
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas-2 px-2.5 py-0.5 text-[11px] font-bold text-accent-text">
                  Chỉ quyền quản trị thành tích
                </span>
              </div>
              <p className="text-xs text-ink-2 leading-relaxed max-w-2xl">
                Tra cứu tóm tắt tài khoản, xem trước ảnh hưởng trước–sau và điều chỉnh tại nguồn kèm lý do kiểm toán. Không chỉnh sửa trực tiếp tổng XP, Level hay Freeze.
              </p>
            </div>
          </div>

          {loading && (
            <span
              role="status"
              aria-live="polite"
              aria-busy="true"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas-2 px-3 py-1 text-xs font-semibold text-accent-text"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 motion-safe:animate-spin" />
              <span>Đang đồng bộ dữ liệu...</span>
            </span>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-canvas p-3.5 flex items-start gap-2.5 text-xs text-ink-2 leading-relaxed">
          <Lock aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-accent-text" />
          <p>
            Màn quản trị chỉ hiển thị tóm tắt an toàn và mã nguồn kiểm toán — không hiển thị nội dung học cá nhân nguyên văn (từ vựng riêng, ghi chú hay câu trả lời chi tiết).
          </p>
        </div>

        {error && (
          <div
            role="alert"
            data-motion-status=""
            className="flex items-start gap-2 rounded-2xl border border-rose-fg/30 bg-rose-bg p-3.5 text-xs text-rose-fg"
          >
            <AlertTriangle aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-rose-fg" />
            <span>{error}</span>
          </div>
        )}

        {/* Account Inspection Search */}
        <search>
          <form
            aria-labelledby={inspectHeadingId}
            onSubmit={handleInspectSubmit}
            className="flex flex-col sm:flex-row sm:items-end gap-3"
            noValidate
          >
            <div className="flex-1 space-y-1.5">
              <label
                id={inspectHeadingId}
                htmlFor={inspectInputId}
                className="block text-xs font-bold text-ink"
              >
                Tra cứu tài khoản theo User ID
              </label>
              <input
                id={inspectInputId}
                name="inspectUserId"
                type="search"
                value={inspectQuery}
                onChange={(e) => {
                  setInspectQuery(e.target.value);
                  setInspectError(null);
                }}
                placeholder="Ví dụ: usr_01J..."
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                aria-invalid={inspectError ? 'true' : undefined}
                className="w-full min-h-[44px] rounded-2xl border border-line bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
              />
            </div>
            <button
              type="submit"
              disabled={isBusy}
              aria-busy={inspecting || undefined}
              className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
            >
              <Search aria-hidden="true" className="h-4 w-4" />
              <span>{inspecting ? 'Đang tra cứu...' : 'Tra cứu tài khoản'}</span>
            </button>
          </form>
        </search>

        {inspectError && (
          <div
            role="alert"
            data-motion-status=""
            className="flex items-start gap-2 rounded-xl border border-rose-fg/30 bg-rose-bg p-3 text-xs text-rose-fg"
          >
            <AlertTriangle aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-rose-fg" />
            <span>{inspectError}</span>
          </div>
        )}
      </div>

      {/* Read-only Account Summary */}
      <div
        data-motion-reveal=""
        className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">
            Tóm tắt tài khoản (chỉ đọc)
          </h3>
          {accountSummary?.asOf && (
            <span className="text-[11px] text-ink-2 tabular-nums">
              Cập nhật: {formatTimestamp(accountSummary.asOf)}
            </span>
          )}
        </div>

        {!accountSummary ? (
          <div className="rounded-2xl border border-dashed border-line bg-canvas p-4 text-xs text-ink-2">
            Chưa chọn tài khoản. Nhập User ID ở trên và nhấn <strong className="font-semibold">Tra cứu tài khoản</strong> để xem tóm tắt chỉ số và lịch sử điều chỉnh.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-line bg-canvas-2 px-3 py-1 font-mono font-semibold text-accent-text">
                ID: {accountSummary.userId}
              </span>
              {accountSummary.displayLabel && (
                <span className="rounded-full border border-line bg-canvas-2 px-3 py-1 font-semibold text-ink">
                  {accountSummary.displayLabel}
                </span>
              )}
              {typeof accountSummary.accountVersion === 'number' && (
                <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-ink-2 tabular-nums">
                  Phiên bản v{accountSummary.accountVersion}
                </span>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-line bg-canvas p-3.5">
                <dt className="text-[11px] font-semibold text-ink-2">Tổng XP xác nhận</dt>
                <dd className="mt-1 text-lg font-extrabold text-ink tabular-nums">
                  {accountSummary.totalXp.toLocaleString('vi-VN')} XP
                </dd>
              </div>
              <div className="rounded-2xl border border-line bg-canvas p-3.5">
                <dt className="text-[11px] font-semibold text-ink-2">Level hiện tại</dt>
                <dd className="mt-1 text-lg font-extrabold text-ink tabular-nums">
                  Lv.{accountSummary.level}
                </dd>
              </div>
              <div className="rounded-2xl border border-line bg-canvas p-3.5">
                <dt className="text-[11px] font-semibold text-ink-2">Ngày học hợp lệ</dt>
                <dd className="mt-1 text-lg font-extrabold text-ink tabular-nums">
                  {accountSummary.learningDays} ngày
                </dd>
              </div>
              <div className="rounded-2xl border border-line bg-canvas p-3.5">
                <dt className="text-[11px] font-semibold text-ink-2">Thời gian xác thực</dt>
                <dd className="mt-1 text-lg font-extrabold text-ink tabular-nums">
                  {formatDurationMinutes(accountSummary.activeMs)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>

      {/* Source-based Adjustment Form + Mandatory Preview */}
      <div
        data-motion-reveal=""
        className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5"
      >
        <div className="space-y-1">
          <h3 id={adjustHeadingId} className="text-base font-bold text-ink">
            Điều chỉnh tại nguồn (bắt buộc xem trước)
          </h3>
          <p className="text-xs text-ink-2 leading-relaxed">
            Mọi thay đổi chỉ tác động vào nguồn cụ thể (<code className="font-mono text-[11px]">receipt</code> hoặc <code className="font-mono text-[11px]">time</code>). Máy chủ sẽ tự tính lại tổng, level và phần phụ thuộc; không làm thay đổi lịch SRS.
          </p>
        </div>

        <form
          aria-labelledby={adjustHeadingId}
          onSubmit={handlePreviewSubmit}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Subject User ID */}
            <div className="space-y-1.5">
              <label htmlFor={subjectIdInputId} className="block text-xs font-bold text-ink">
                Mã tài khoản mục tiêu (Subject ID) <span aria-hidden="true" className="text-rose-fg">*</span>
              </label>
              <input
                id={subjectIdInputId}
                name="subjectId"
                type="text"
                required
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  invalidatePreviewIfNeeded();
                }}
                placeholder="Nhập hoặc tra cứu User ID"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full min-h-[44px] rounded-2xl border border-line bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
              />
            </div>

            {/* Source Object ID */}
            <div className="space-y-1.5">
              <label htmlFor={objectIdInputId} className="block text-xs font-bold text-ink">
                {action === 'add'
                  ? 'Mã biên nhận nguồn (Source Receipt ID)'
                  : 'Mã nguồn (Source ID)'}{' '}
                <span aria-hidden="true" className="text-rose-fg">*</span>
              </label>
              <input
                id={objectIdInputId}
                name="objectId"
                type="text"
                required
                value={objectId}
                onChange={(e) => {
                  setObjectId(e.target.value);
                  invalidatePreviewIfNeeded();
                }}
                placeholder={
                  objectKind === 'receipt'
                    ? 'Ví dụ: rcpt_20261209_001'
                    : 'Ví dụ: seg_20261209_001'
                }
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full min-h-[44px] rounded-2xl border border-line bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
              />
              {action === 'add' && objectKind === 'receipt' && (
                <p className="text-[11px] text-accent-text">
                  Cần nhập đúng Source Receipt ID của biên nhận hợp lệ đang ở trạng thái pending/error bị thiếu phân bổ.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Object Kind */}
            <fieldset className="space-y-2 border-0 p-0 m-0">
              <legend className="text-xs font-bold text-ink">
                Loại đối tượng nguồn
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      value: 'receipt' as const,
                      label: 'Biên nhận (receipt)',
                      icon: FileCheck2,
                    },
                    {
                      value: 'time' as const,
                      label: 'Thời gian (time)',
                      icon: Clock,
                    },
                  ] as const
                ).map((option) => {
                  const Icon = option.icon;
                  const selected = objectKind === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`min-h-[48px] flex items-center gap-2 rounded-2xl border p-3 text-xs font-semibold cursor-pointer motion-safe:transition-colors motion-reduce:transition-none focus-within:ring-2 focus-within:ring-accent/40 ${
                        selected
                          ? 'border-accent bg-tint text-accent-text'
                          : 'border-line bg-surface text-ink hover:bg-canvas'
                      }`}
                    >
                      <input
                        type="radio"
                        name="objectKind"
                        value={option.value}
                        checked={selected}
                        onChange={() => {
                          setObjectKind(option.value);
                          if (option.value === 'time' && action === 'add') {
                            setAction('exclude');
                          }
                          invalidatePreviewIfNeeded();
                        }}
                        className="accent-[#DB2777]"
                      />
                      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                      <span>{option.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Action */}
            <fieldset className="space-y-2 border-0 p-0 m-0">
              <legend className="text-xs font-bold text-ink">
                Hành động điều chỉnh
              </legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    { value: 'exclude' as const, label: 'Loại bỏ (exclude)', disabled: false },
                    { value: 'restore' as const, label: 'Phục hồi (restore)', disabled: false },
                    {
                      value: 'add' as const,
                      label: 'Bổ sung (add)',
                      disabled: objectKind !== 'receipt',
                    },
                  ] as const
                ).map((option) => {
                  const selected = action === option.value;
                  return (
                    <label
                      key={option.value}
                      aria-disabled={option.disabled || undefined}
                      className={`min-h-[48px] flex items-center gap-2 rounded-2xl border p-3 text-xs font-semibold motion-safe:transition-colors motion-reduce:transition-none focus-within:ring-2 focus-within:ring-accent/40 ${
                        option.disabled
                          ? 'border-line bg-canvas-2 text-ink-3 cursor-not-allowed'
                          : selected
                            ? 'border-accent bg-tint text-accent-text cursor-pointer'
                            : 'border-line bg-surface text-ink hover:bg-canvas cursor-pointer'
                      }`}
                    >
                      <input
                        type="radio"
                        name="action"
                        value={option.value}
                        checked={selected}
                        disabled={option.disabled}
                        onChange={() => {
                          if (option.disabled) return;
                          setAction(option.value);
                          invalidatePreviewIfNeeded();
                        }}
                        className="accent-[#DB2777] disabled:cursor-not-allowed"
                      />
                      <span>{option.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>

          {/* Contract notice for add action */}
          <div className="rounded-2xl border border-line bg-canvas-2 p-3 flex items-start gap-2 text-xs text-ink-2 leading-relaxed">
            <Info aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-ink-2" />
            <p>
              <strong className="font-semibold text-ink">
                Bổ sung tại nguồn (add): chỉ hỗ trợ cho biên nhận (receipt)
              </strong>{' '}
              hợp lệ đang ở trạng thái <code className="font-mono text-[11px]">pending</code>/<code className="font-mono text-[11px]">error</code> bị thiếu phân bổ — bắt buộc có đúng <strong className="font-semibold text-ink">Source Receipt ID</strong>. Không bao giờ tạo XP tùy ý hay chứng cứ nguồn mới; đối tượng thời gian (<code className="font-mono text-[11px]">time</code>) không hỗ trợ <code className="font-mono text-[11px]">add</code>.
            </p>
          </div>

          {/* Mandatory Reason */}
          <div className="space-y-1.5">
            <label htmlFor={reasonInputId} className="block text-xs font-bold text-ink">
              Lý do điều chỉnh <span aria-hidden="true" className="text-rose-fg">*</span>
            </label>
            <textarea
              id={reasonInputId}
              name="reason"
              required
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                invalidatePreviewIfNeeded();
              }}
              aria-describedby={reasonHelpId}
              placeholder="Ghi rõ căn cứ xác minh hoặc mã phiếu hỗ trợ..."
              className="w-full rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
            />
            <p id={reasonHelpId} className="text-[11px] text-ink-2">
              Lý do được lưu vĩnh viễn cùng người thực hiện, thời điểm và ảnh chụp trước–sau.
            </p>
          </div>

          {/* Preview Invalidation Notice */}
          {previewInvalidatedNotice && (
            <div
              role="status"
              aria-live="polite"
              data-motion-status=""
              className="flex items-start gap-2 rounded-2xl border border-no-text/30 bg-no-bg p-3 text-xs text-no-text"
            >
              <ShieldAlert aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-no-text" />
              <span>{previewInvalidatedNotice}</span>
            </div>
          )}

          {/* Form / Apply Error */}
          {formError && (
            <div
              role="alert"
              data-motion-status=""
              className="flex items-start gap-2 rounded-2xl border border-rose-fg/30 bg-rose-bg p-3 text-xs text-rose-fg"
            >
              <AlertTriangle aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-rose-fg" />
              <span>{formError}</span>
            </div>
          )}

          {/* Apply Success */}
          {applyNotice && (
            <div
              role="status"
              aria-live="polite"
              data-motion-status=""
              className="flex items-center gap-2 rounded-2xl border border-ok-text/30 bg-ok-bg p-3 text-xs font-semibold text-ok-text"
            >
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-ok-text" />
              <span>{applyNotice}</span>
            </div>
          )}

          {/* Preview Before/After Panel */}
          {hasValidPreview && preview && (
            <div
              data-motion-status=""
              aria-live="polite"
              className="rounded-2xl border border-line bg-canvas-2 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-accent-text">
                  <Eye aria-hidden="true" className="h-4 w-4" />
                  <span>Bản xem trước ảnh hưởng (hợp lệ cho biểu mẫu hiện tại)</span>
                </div>
                <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-2">
                  Token: {preview.token}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
                <SnapshotBox title="Trước điều chỉnh (Before)" data={preview.before} />
                <div className="hidden md:flex items-center justify-center text-accent-text">
                  <ArrowRight aria-hidden="true" className="h-5 w-5" />
                </div>
                <SnapshotBox title="Sau điều chỉnh (After)" data={preview.after} />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={isBusy}
              aria-busy={previewing || undefined}
              className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-accent bg-surface px-5 py-2.5 text-sm font-bold text-accent-text hover:bg-tint disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
            >
              <Eye aria-hidden="true" className="h-4 w-4" />
              <span>{previewing ? 'Đang xem trước...' : 'Xem trước ảnh hưởng'}</span>
            </button>

            <button
              type="button"
              onClick={handleApplyClick}
              disabled={!hasValidPreview || isBusy}
              aria-busy={applying || undefined}
              className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
            >
              <ShieldCheck aria-hidden="true" className="h-4 w-4" />
              <span>{applying ? 'Đang áp dụng...' : 'Áp dụng điều chỉnh'}</span>
            </button>

            {!hasValidPreview && (
              <span className="text-xs text-ink-2">
                Cần bản xem trước hợp lệ trước khi áp dụng.
              </span>
            )}
          </div>
        </form>
      </div>

      {/* Audit History */}
      <div
        data-motion-reveal=""
        className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <History aria-hidden="true" className="h-4 w-4 text-accent-text" />
          <h3 className="text-base font-bold text-ink">
            Lịch sử điều chỉnh nguồn
          </h3>
          <span className="rounded-full bg-tint px-2.5 py-0.5 text-[11px] font-bold text-accent-text tabular-nums">
            {history.length}
          </span>
        </div>

        {history.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-canvas p-4 text-xs text-ink-2">
            Chưa có bản ghi điều chỉnh nào cho tài khoản đang xem.
          </p>
        ) : (
          <ol className="space-y-2.5">
            {history.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-line bg-canvas-2 p-3.5 space-y-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        item.action === 'exclude'
                          ? 'bg-rose-bg text-rose-fg'
                          : item.action === 'add'
                            ? 'bg-sky-bg text-sky-fg'
                            : 'bg-ok-bg text-ok-text'
                      }`}
                    >
                      {item.action === 'exclude'
                        ? 'Loại bỏ'
                        : item.action === 'restore'
                          ? 'Phục hồi'
                          : item.action === 'add'
                            ? 'Bổ sung'
                            : item.action}
                    </span>
                    <span className="rounded-full border border-line bg-canvas-2 px-2.5 py-0.5 font-mono text-[11px] text-accent-text">
                      {item.objectKind}: {item.objectId}
                    </span>
                    {item.status && (
                      <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-ink-2">
                        {item.status}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-ink-2 tabular-nums">
                    {formatTimestamp(item.createdAt)}
                  </span>
                </div>

                <p className="text-ink leading-relaxed">{item.reason}</p>

                {item.actorLabel && (
                  <p className="text-[11px] text-ink-2">
                    Người thực hiện: <span className="font-semibold text-ink-2">{item.actorLabel}</span>
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export default AchievementAdminPanel;
