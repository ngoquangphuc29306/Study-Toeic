'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  EyeOff,
  Lock,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldOff,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';

export type LearningPrivacyKey = 'leaderboard' | 'hall' | 'activity' | 'profile';

export interface LearningPrivacyValue {
  version: number;
  leaderboard: boolean;
  hall: boolean;
  activity: boolean;
  profile: boolean;
}

export type LearningPrivacyPatch = Partial<Record<LearningPrivacyKey, boolean>>;

export interface LearningPrivacySettingsProps {
  value: LearningPrivacyValue | null;
  loading: boolean;
  error: string | null;
  onSave: (patch: LearningPrivacyPatch, expectedVersion: number) => Promise<void>;
  onReload: () => void;
}

type PrivacyDraft = Record<LearningPrivacyKey, boolean>;

interface PrivacyToggleDefinition {
  readonly key: LearningPrivacyKey;
  readonly label: string;
  readonly scopeLabel: string;
  readonly description: string;
  readonly independentNote: string;
  readonly icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const PRIVACY_TOGGLES: readonly PrivacyToggleDefinition[] = [
  {
    key: 'leaderboard',
    label: 'Bảng xếp hạng cộng đồng',
    scopeLabel: 'Xếp hạng theo kỳ',
    description:
      'Cho phép tên hiển thị và avatar của bạn xuất hiện trong bảng xếp hạng học tập khi mục cộng đồng mở.',
    independentNote: 'Độc lập với Đại sảnh, hoạt động gần đây và hồ sơ công khai.',
    icon: Trophy,
  },
  {
    key: 'hall',
    label: 'Đại sảnh vinh danh',
    scopeLabel: 'Vinh danh và kỷ lục',
    description:
      'Cho phép tên hiển thị xuất hiện trong các mục vinh danh đã chốt khi bạn đủ điều kiện và đồng ý.',
    independentNote: 'Rời bảng xếp hạng không tự tắt quyền Đại sảnh và ngược lại.',
    icon: Award,
  },
  {
    key: 'activity',
    label: 'Hoạt động cộng đồng',
    scopeLabel: 'Bảng tin 7 ngày',
    description:
      'Cho phép bạn chủ động chia sẻ thẻ thành tích sau khi xem trước. Không bao giờ tự đăng từng XP hay lỗi sai.',
    independentNote: 'Bật lại sau khi thu hồi sẽ không tự đăng lại lịch sử cũ.',
    icon: Users,
  },
  {
    key: 'profile',
    label: 'Hồ sơ công khai',
    scopeLabel: 'Trang hồ sơ học tập',
    description:
      'Cho phép người học khác xem phần thành tích công khai của bạn qua tên hiển thị và avatar đã chọn.',
    independentNote: 'Bật hồ sơ công khai không tự bật bảng xếp hạng, Đại sảnh hay bảng tin.',
    icon: UserCheck,
  },
];

function extractDraft(value: LearningPrivacyValue): PrivacyDraft {
  return {
    leaderboard: value.leaderboard,
    hall: value.hall,
    activity: value.activity,
    profile: value.profile,
  };
}

function isConflictError(err: unknown): boolean {
  if (err && typeof err === 'object') {
    const record = err as { code?: unknown; message?: unknown };
    if (record.code === 'VERSION_CONFLICT' || record.code === 'KEY_CONFLICT') {
      return true;
    }
    if (
      typeof record.message === 'string' &&
      /version_conflict|conflict|phiên bản|xung đột|đã thay đổi/i.test(record.message)
    ) {
      return true;
    }
  }
  if (err instanceof Error) {
    return /version_conflict|conflict|phiên bản|xung đột|đã thay đổi/i.test(err.message);
  }
  if (typeof err === 'string') {
    return /version_conflict|conflict|phiên bản|xung đột|đã thay đổi/i.test(err);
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

export function LearningPrivacySettings({
  value,
  loading,
  error,
  onSave,
  onReload,
}: LearningPrivacySettingsProps) {
  const headingId = useId();
  const baseSwitchId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  const [draftOverrides, setDraftOverrides] = useState<LearningPrivacyPatch>({});
  const [savingAction, setSavingAction] = useState<'save' | 'revoke' | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasConflict, setHasConflict] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Restrained one-time first-entry reveal
  useEffect(() => {
    if (hasRevealedRef.current || !sectionRef.current || !value) return;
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
  }, [prefersReducedMotion, value]);

  // Subtle status/alert transition without resetting draft
  useEffect(() => {
    if ((!saveError && !savedNotice && !error) || !sectionRef.current) return;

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
  }, [error, prefersReducedMotion, saveError, savedNotice]);

  const effectiveDraft = useMemo<PrivacyDraft | null>(() => {
    if (!value) return null;
    const base = extractDraft(value);
    return {
      leaderboard: draftOverrides.leaderboard ?? base.leaderboard,
      hall: draftOverrides.hall ?? base.hall,
      activity: draftOverrides.activity ?? base.activity,
      profile: draftOverrides.profile ?? base.profile,
    };
  }, [draftOverrides, value]);

  const dirtyPatch = useMemo<LearningPrivacyPatch>(() => {
    if (!value || !effectiveDraft) return {};
    const patch: LearningPrivacyPatch = {};
    for (const item of PRIVACY_TOGGLES) {
      if (effectiveDraft[item.key] !== value[item.key]) {
        patch[item.key] = effectiveDraft[item.key];
      }
    }
    return patch;
  }, [effectiveDraft, value]);

  const dirtyKeys = Object.keys(dirtyPatch) as LearningPrivacyKey[];
  const isDirty = dirtyKeys.length > 0;
  const isBusy = savingAction !== null;

  const activeDraftCount = effectiveDraft
    ? PRIVACY_TOGGLES.filter((item) => effectiveDraft[item.key]).length
    : 0;
  const activeSavedCount = value
    ? PRIVACY_TOGGLES.filter((item) => value[item.key]).length
    : 0;

  const handleToggle = (key: LearningPrivacyKey, checked: boolean) => {
    if (!value || isBusy) return;
    setDraftOverrides((prev) => {
      const next = { ...prev };
      if (checked === value[key]) {
        delete next[key];
      } else {
        next[key] = checked;
      }
      return next;
    });
    setSavedNotice(null);
    if (!hasConflict) {
      setSaveError(null);
    }
  };

  const handleReloadClick = () => {
    setDraftOverrides({});
    setSavedNotice(null);
    setSaveError(null);
    setHasConflict(false);
    onReload();
  };

  const handleDiscardDraft = () => {
    if (!value || isBusy) return;
    setDraftOverrides({});
    setSaveError(null);
    setHasConflict(false);
    setSavedNotice('Đã khôi phục bản nháp về trạng thái đang lưu.');
  };

  const handleSaveSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!value || !effectiveDraft || isBusy || !isDirty) return;

    setSavingAction('save');
    setSaveError(null);
    setHasConflict(false);
    setSavedNotice(null);

    try {
      await onSave(dirtyPatch, value.version);
      setSavedNotice('Đã lưu lựa chọn quyền riêng tư.');
    } catch (err) {
      const conflict = isConflictError(err);
      setHasConflict(conflict);
      setSaveError(
        conflict
          ? 'Phiên bản cài đặt đã thay đổi ở nơi khác. Bản nháp của bạn vẫn được giữ nguyên — hãy tải lại dữ liệu mới nhất trước khi lưu.'
          : formatErrorMessage(
              err,
              'Không thể lưu cài đặt quyền riêng tư. Bản nháp của bạn vẫn được giữ nguyên.',
            ),
      );
    } finally {
      setSavingAction(null);
    }
  };

  const handleRevokeAll = async () => {
    if (!value || isBusy) return;

    setSavingAction('revoke');
    setSaveError(null);
    setHasConflict(false);
    setSavedNotice(null);

    const revokePatch: LearningPrivacyPatch = {
      leaderboard: false,
      hall: false,
      activity: false,
      profile: false,
    };

    try {
      await onSave(revokePatch, value.version);
      setDraftOverrides({
        leaderboard: false,
        hall: false,
        activity: false,
        profile: false,
      });
      setSavedNotice(
        'Đã thu hồi toàn bộ quyền công khai. Tiến bộ cá nhân của bạn vẫn được giữ nguyên.',
      );
    } catch (err) {
      const conflict = isConflictError(err);
      setHasConflict(conflict);
      setSaveError(
        conflict
          ? 'Phiên bản cài đặt đã thay đổi nên chưa thể thu hồi. Hãy tải lại phiên bản mới nhất rồi thử lại.'
          : formatErrorMessage(
              err,
              'Không thể thu hồi quyền công khai lúc này. Vui lòng thử lại.',
            ),
      );
    } finally {
      setSavingAction(null);
    }
  };

  // Hide privacy controls when no data has been loaded yet
  if (!value || !effectiveDraft) {
    return (
      <section
        ref={sectionRef}
        aria-labelledby={headingId}
        className="rounded-2xl border border-[#F3C6DB] bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#BE185D]">
              <Shield aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h2 id={headingId} className="text-lg font-bold text-gray-900">
                Quyền riêng tư học tập
              </h2>
              <p className="text-xs text-gray-600">
                Mặc định mọi quyền công khai đều tắt để bảo vệ không gian học riêng tư.
              </p>
            </div>
          </div>

          {loading && (
            <span
              role="status"
              aria-live="polite"
              aria-busy="true"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-[#FFF7FA] px-3 py-1 text-xs font-semibold text-[#BE185D]"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 motion-safe:animate-spin" />
              <span>Đang tải cài đặt quyền riêng tư...</span>
            </span>
          )}
        </div>

        {loading && !error && (
          <div aria-hidden="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-24 rounded-2xl border border-[#F3C6DB] bg-[#FFF9FA]"
              />
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            data-motion-status=""
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-rose-700" />
              <div className="space-y-1">
                <p className="font-bold">Không tải được cài đặt quyền riêng tư</p>
                <p>{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReloadClick}
              disabled={loading}
              className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-900 hover:bg-rose-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Tải lại</span>
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[#F3C6DB] bg-[#FFF9FA] p-4 text-xs text-gray-700">
            <div className="flex items-start gap-2.5">
              <EyeOff aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-[#BE185D]" />
              <p>
                Chưa có dữ liệu quyền riêng tư được tải. Các công tắc được ẩn cho đến khi đồng bộ thành công từ máy chủ.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReloadClick}
              className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F9A8D4] bg-white px-4 py-2 text-xs font-bold text-[#9D174D] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Tải lại</span>
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="rounded-2xl border border-[#F3C6DB] bg-white p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <header data-motion-reveal="" className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#BE185D]">
            <Shield aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={headingId} className="text-lg font-bold text-gray-900">
                Quyền riêng tư học tập
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FBCFE8] bg-[#FFF7FA] px-2.5 py-0.5 text-[11px] font-bold text-[#9D174D] tabular-nums">
                Phiên bản v{value.version}
              </span>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed max-w-2xl">
              Bốn quyền công khai mặc định bật và có thể tắt độc lập. Tắt mọi quyền công khai vẫn giữ trọn vẹn tiến bộ cá nhân của bạn.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReloadClick}
          disabled={loading || isBusy}
          className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#FBCFE8] bg-[#FFF9FA] px-3.5 py-2 text-xs font-bold text-[#9D174D] hover:bg-[#FFF1F2] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
        >
          <RefreshCw
            aria-hidden="true"
            className={`h-3.5 w-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`}
          />
          <span>{loading ? 'Đang tải lại...' : 'Tải lại'}</span>
        </button>
      </header>

      {/* Privacy guarantee + Phase 4 no-public-endpoint notice */}
      <div
        data-motion-reveal=""
        className="rounded-2xl border border-[#F3C6DB] bg-[#FFF9FA] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div className="flex items-start gap-2.5 text-xs text-gray-700 leading-relaxed">
          <Lock aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-[#BE185D]" />
          <div className="space-y-1">
            <p className="font-semibold text-gray-900">
              Chọn công tắc chưa tự động công khai dữ liệu
            </p>
            <p>
              Thay đổi chỉ được ghi nhận khi bạn bấm <strong className="font-semibold">Lưu quyền riêng tư</strong>. Các màn và cổng cộng đồng công khai hiện chưa mở; cài đặt này chuẩn bị trước lựa chọn của bạn.
            </p>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2 rounded-xl border border-[#FBCFE8] bg-white px-3 py-2 text-xs">
          <span className="text-gray-600">Đang bật:</span>
          <span className="font-bold text-[#9D174D] tabular-nums">
            {activeSavedCount}/4
          </span>
          {isDirty && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums">
              Nháp: {activeDraftCount}/4
            </span>
          )}
        </div>
      </div>

      {/* External load/refresh error while keeping loaded data visible */}
      {error && (
        <div
          role="alert"
          data-motion-status=""
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-rose-700" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={handleReloadClick}
            disabled={loading || isBusy}
            className="toeic-pressable min-h-[40px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-900 hover:bg-rose-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Tải lại dữ liệu</span>
          </button>
        </div>
      )}

      {/* Four independent switches form */}
      <form
        aria-labelledby={headingId}
        onSubmit={handleSaveSubmit}
        className="space-y-4"
        noValidate
      >
        <fieldset className="space-y-3 border-0 p-0 m-0">
          <legend className="text-xs font-bold uppercase tracking-wide text-[#9D174D]">
            Bốn quyền công khai độc lập
          </legend>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {PRIVACY_TOGGLES.map((item) => {
              const Icon = item.icon;
              const checked = effectiveDraft[item.key];
              const savedChecked = value[item.key];
              const changed = checked !== savedChecked;
              const switchId = `${baseSwitchId}-${item.key}`;
              const descId = `${switchId}-desc`;

              return (
                <div
                  key={item.key}
                  data-motion-reveal=""
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 motion-safe:transition-[border-color,background-color,box-shadow] motion-safe:duration-150 motion-reduce:transition-none ${
                    changed
                      ? 'border-[#DB2777] bg-[#FFF5F8]'
                      : checked
                        ? 'border-[#F9A8D4] bg-[#FFFDFD]'
                        : 'border-[#F3C6DB] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          checked
                            ? 'bg-[#FCE7F3] text-[#BE185D]'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon aria-hidden={true} className="h-4 w-4" />
                      </span>
                      <div className="space-y-0.5 min-w-0">
                        <label
                          htmlFor={switchId}
                          className="block text-sm font-bold text-gray-900 cursor-pointer"
                        >
                          {item.label}
                        </label>
                        <span className="inline-block text-[11px] font-semibold text-[#9D174D]">
                          {item.scopeLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 min-h-[44px]">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          checked
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {checked ? 'Đang bật' : 'Đang tắt'}
                      </span>
                      <span className="relative inline-flex h-11 w-14 items-center justify-center">
                        <input
                          id={switchId}
                          name={item.key}
                          type="checkbox"
                          role="switch"
                          aria-describedby={descId}
                          checked={checked}
                          disabled={isBusy}
                          onChange={(e) => handleToggle(item.key, e.target.checked)}
                          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                        />
                        <span
                          aria-hidden="true"
                          className="relative block h-7 w-12 rounded-full bg-slate-300 motion-safe:transition-colors motion-safe:duration-200 peer-checked:bg-[#DB2777] peer-disabled:opacity-60 peer-focus-visible:ring-2 peer-focus-visible:ring-[#BE185D] peer-focus-visible:ring-offset-2 motion-reduce:transition-none"
                        >
                          <span
                            className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
                              checked ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </span>
                      </span>
                    </div>
                  </div>

                  <div id={descId} className="space-y-1 text-xs text-gray-600 leading-relaxed">
                    <p>{item.description}</p>
                    <p className="text-[11px] text-gray-500">{item.independentNote}</p>
                  </div>

                  {changed && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#9D174D]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#DB2777]" aria-hidden="true" />
                      <span>
                        Chưa lưu · Đang lưu: {savedChecked ? 'Bật' : 'Tắt'} → Nháp:{' '}
                        {checked ? 'Bật' : 'Tắt'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        {/* Save / conflict error alert */}
        {saveError && (
          <div
            role="alert"
            data-motion-status=""
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle aria-hidden="true" className="h-4 w-4 mt-0.5 shrink-0 text-rose-700" />
              <div className="space-y-1">
                <p className="font-bold">
                  {hasConflict ? 'Xung đột phiên bản cài đặt' : 'Không thể lưu thay đổi'}
                </p>
                <p>{saveError}</p>
              </div>
            </div>

            {hasConflict && (
              <button
                type="button"
                onClick={handleReloadClick}
                disabled={loading || isBusy}
                className="toeic-pressable min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-bold text-rose-900 hover:bg-rose-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
              >
                <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Tải lại phiên bản mới</span>
              </button>
            )}
          </div>
        )}

        {/* Success status */}
        {savedNotice && (
          <div
            role="status"
            aria-live="polite"
            data-motion-status=""
            className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
          >
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Action bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={!isDirty || isBusy || loading}
              aria-busy={savingAction === 'save' || undefined}
              className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#DB2777] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#BE185D] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
            >
              <span>
                {savingAction === 'save'
                  ? 'Đang lưu...'
                  : isDirty
                    ? `Lưu quyền riêng tư (${dirtyKeys.length})`
                    : 'Lưu quyền riêng tư'}
              </span>
            </button>

            {isDirty && (
              <button
                type="button"
                onClick={handleDiscardDraft}
                disabled={isBusy}
                className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#FBCFE8] bg-white px-4 py-2 text-xs font-bold text-gray-700 hover:bg-[#FFF9FA] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
              >
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Hủy bản nháp</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleRevokeAll}
            disabled={isBusy || loading}
            aria-busy={savingAction === 'revoke' || undefined}
            className="toeic-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-900 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 cursor-pointer"
          >
            <ShieldOff aria-hidden="true" className="h-4 w-4" />
            <span>
              {savingAction === 'revoke' ? 'Đang thu hồi...' : 'Thu hồi tất cả'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}

export default LearningPrivacySettings;
