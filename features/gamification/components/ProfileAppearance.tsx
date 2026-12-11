'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Lock,
  Sparkles,
  User,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type { ProfileAppearanceData } from '../types';

export interface ProfileAppearanceProps {
  data: ProfileAppearanceData;
  onSave: (patch: {
    avatarFrame: number | null;
    titleLevel: number | null;
    celebrationEnabled: boolean;
  }) => Promise<void>;
}

interface MilestoneStyleOption {
  level: number;
  label: string;
  frameRingClass: string;
}

const MILESTONE_OPTIONS: readonly MilestoneStyleOption[] = [
  {
    level: 5,
    label: 'Khởi sắc',
    frameRingClass: 'border-2 border-accent bg-tint text-accent-text',
  },
  {
    level: 20,
    label: 'Bền bước',
    frameRingClass: 'border-2 border-accent ring-2 ring-tint-2 ring-offset-2 bg-tint text-accent-text',
  },
  {
    level: 50,
    label: 'Vững nhịp',
    frameRingClass: 'border-2 border-accent ring-2 ring-accent ring-offset-2 bg-tint text-accent-text',
  },
  {
    level: 100,
    label: 'Đường dài',
    frameRingClass: 'border-2 border-accent-hover ring-2 ring-accent ring-offset-2 bg-tint-2 text-accent-text',
  },
];

function getOptionMeta(level: number | null): MilestoneStyleOption | null {
  if (level === null) return null;
  return MILESTONE_OPTIONS.find((opt) => opt.level === level) ?? null;
}

export function ProfileAppearance({ data, onSave }: ProfileAppearanceProps) {
  const headingId = useId();
  const celebrationHelpId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const previewFrameRef = useRef<HTMLDivElement>(null);
  const hasRevealedRef = useRef(false);
  const prevFrameRef = useRef<number | null | undefined>(undefined);
  const prefersReducedMotion = usePrefersReducedMotion();

  // Respect existing choices verbatim — never auto-replace when higher levels unlock
  const [selectedFrame, setSelectedFrame] = useState<number | null>(() => data.avatarFrame);
  const [selectedTitle, setSelectedTitle] = useState<number | null>(() => data.titleLevel);
  const [celebrationEnabled, setCelebrationEnabled] = useState<boolean>(
    () => data.celebrationEnabled,
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const availableSet = new Set(data.availableFrames);

  const isFrameSelectable = (level: number) =>
    availableSet.has(level) || data.avatarFrame === level;

  const isTitleSelectable = (level: number) =>
    availableSet.has(level) || data.titleLevel === level;

  const activeFrameMeta = getOptionMeta(selectedFrame);
  const activeTitleMeta = getOptionMeta(selectedTitle);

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
          stagger: 0.05,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  // Subtle preview settle when user switches selected avatar frame (respects reduced motion)
  useEffect(() => {
    if (prevFrameRef.current === undefined) {
      prevFrameRef.current = selectedFrame;
      return;
    }
    if (prevFrameRef.current === selectedFrame || !previewFrameRef.current) return;
    prevFrameRef.current = selectedFrame;

    const ctx = gsap.context(() => {
      if (!previewFrameRef.current) return;
      if (prefersReducedMotion) {
        gsap.set(previewFrameRef.current, { clearProps: 'transform' });
        return;
      }
      gsap.fromTo(
        previewFrameRef.current,
        { scale: 0.96 },
        {
          scale: 1,
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
          clearProps: 'transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion, selectedFrame]);

  // Short save-status / error notice transition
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

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    // Guard against granting unavailable frame or title
    if (selectedFrame !== null && !isFrameSelectable(selectedFrame)) {
      setSaveError('Khung đại diện này chưa được mở khóa.');
      return;
    }
    if (selectedTitle !== null && !isTitleSelectable(selectedTitle)) {
      setSaveError('Danh hiệu này chưa được mở khóa.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSavedNotice(null);

    try {
      await onSave({
        avatarFrame: selectedFrame,
        titleLevel: selectedTitle,
        celebrationEnabled,
      });
      setSavedNotice('Đã lưu tùy chỉnh hiển thị cá nhân.');
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể lưu tùy chỉnh lúc này. Lựa chọn của bạn vẫn được giữ nguyên.',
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
      <div className="space-y-1">
        <h2
          id={headingId}
          className="text-lg sm:text-xl font-black tracking-tight text-ink flex items-center gap-2"
        >
          <Award aria-hidden="true" className="w-5 h-5 text-accent-text" />
          <span>Khung đại diện & Danh hiệu</span>
        </h2>
        <p className="text-xs sm:text-sm text-ink-2">
          Cá nhân hóa hồ sơ theo các mốc Level đã mở (5 / 20 / 50 / 100). Mở mốc mới không tự thay đổi lựa chọn bạn đang dùng và không tự bật chia sẻ công khai.
        </p>
      </div>

      {/* Live Preview Card */}
      <div
        data-motion-reveal=""
        aria-label="Xem trước hiển thị cá nhân"
        className="rounded-2xl border border-line bg-canvas-2 p-5 flex items-center gap-4"
      >
        <div
          ref={previewFrameRef}
          data-preview-frame={selectedFrame ?? 'none'}
          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full motion-safe:transition-[transform,box-shadow,border-color,background-color] motion-safe:duration-200 motion-safe:ease-out motion-reduce:transition-none motion-reduce:transform-none ${
            activeFrameMeta
              ? activeFrameMeta.frameRingClass
              : 'border border-line bg-surface text-ink-2'
          }`}
        >
          <User aria-hidden="true" className="h-7 w-7" />
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-bold text-ink">
            Xem trước hồ sơ của bạn
          </p>
          <p className="text-xs text-ink-2">
            Khung:{' '}
            <strong className="text-ink">
              {activeFrameMeta ? `${activeFrameMeta.label} (Lv.${activeFrameMeta.level})` : 'Không khung'}
            </strong>
          </p>
          <p className="text-xs text-ink-2">
            Danh hiệu:{' '}
            <strong className="text-accent-text">
              {activeTitleMeta ? activeTitleMeta.label : 'Không hiển thị'}
            </strong>
          </p>
        </div>
      </div>

      <form
        data-motion-reveal=""
        onSubmit={handleSubmit}
        aria-label="Tùy chỉnh khung, danh hiệu và hiệu ứng chúc mừng"
        className="rounded-2xl border border-line bg-surface p-5 space-y-5"
      >
        {/* Avatar Frame Selection */}
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-bold text-ink">
            Khung đại diện
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <label
              className={`min-h-[56px] flex items-center gap-2.5 rounded-2xl border p-3 text-xs font-semibold cursor-pointer motion-safe:transition-[transform,background-color,border-color,box-shadow] motion-safe:duration-150 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:transform-none focus-within:ring-2 focus-within:ring-accent/40 ${
                selectedFrame === null
                  ? 'border-accent bg-tint text-accent-text'
                  : 'border-line bg-surface text-ink hover:bg-canvas hover:border-accent/50'
              }`}
            >
              <input
                type="radio"
                name="avatarFrame"
                value="none"
                checked={selectedFrame === null}
                onChange={() => {
                  setSelectedFrame(null);
                  setSaveError(null);
                  setSavedNotice(null);
                }}
                className="accent-[#DB2777]"
              />
              <span>Không khung</span>
            </label>

            {MILESTONE_OPTIONS.map((option) => {
              const unlocked = isFrameSelectable(option.level);
              const checked = selectedFrame === option.level;
              return (
                <label
                  key={`frame-${option.level}`}
                  className={`min-h-[56px] flex items-center justify-between gap-2 rounded-2xl border p-3 text-xs font-semibold motion-safe:transition-[transform,background-color,border-color,box-shadow] motion-safe:duration-150 motion-safe:ease-out motion-reduce:transition-none motion-reduce:transform-none ${
                    !unlocked
                      ? 'border-line bg-canvas-2 text-ink-2 cursor-not-allowed'
                      : checked
                        ? 'border-accent bg-tint text-accent-text cursor-pointer motion-safe:hover:-translate-y-0.5 focus-within:ring-2 focus-within:ring-accent/40'
                        : 'border-line bg-surface text-ink hover:bg-canvas hover:border-accent/50 cursor-pointer motion-safe:hover:-translate-y-0.5 focus-within:ring-2 focus-within:ring-accent/40'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="radio"
                      name="avatarFrame"
                      value={String(option.level)}
                      checked={checked}
                      disabled={!unlocked}
                      onChange={() => {
                        if (!unlocked) return;
                        setSelectedFrame(option.level);
                        setSaveError(null);
                        setSavedNotice(null);
                      }}
                      className="accent-[#DB2777]"
                    />
                    <span className="truncate">
                      {option.label}
                      <span className="block text-[11px] font-normal text-ink-2 tabular-nums">
                        Lv.{option.level}
                      </span>
                    </span>
                  </span>
                  {!unlocked && (
                    <Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-3" />
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Optional Title Selection */}
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-bold text-ink">
            Danh hiệu (tùy chọn)
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <label
              className={`min-h-[56px] flex items-center gap-2.5 rounded-2xl border p-3 text-xs font-semibold cursor-pointer motion-safe:transition-[transform,background-color,border-color,box-shadow] motion-safe:duration-150 motion-safe:ease-out motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:transform-none focus-within:ring-2 focus-within:ring-accent/40 ${
                selectedTitle === null
                  ? 'border-accent bg-tint text-accent-text'
                  : 'border-line bg-surface text-ink hover:bg-canvas hover:border-accent/50'
              }`}
            >
              <input
                type="radio"
                name="titleLevel"
                value="none"
                checked={selectedTitle === null}
                onChange={() => {
                  setSelectedTitle(null);
                  setSaveError(null);
                  setSavedNotice(null);
                }}
                className="accent-[#DB2777]"
              />
              <span>Không hiển thị</span>
            </label>

            {MILESTONE_OPTIONS.map((option) => {
              const unlocked = isTitleSelectable(option.level);
              const checked = selectedTitle === option.level;
              return (
                <label
                  key={`title-${option.level}`}
                  className={`min-h-[56px] flex items-center justify-between gap-2 rounded-2xl border p-3 text-xs font-semibold motion-safe:transition-[transform,background-color,border-color,box-shadow] motion-safe:duration-150 motion-safe:ease-out motion-reduce:transition-none motion-reduce:transform-none ${
                    !unlocked
                      ? 'border-line bg-canvas-2 text-ink-2 cursor-not-allowed'
                      : checked
                        ? 'border-accent bg-tint text-accent-text cursor-pointer motion-safe:hover:-translate-y-0.5 focus-within:ring-2 focus-within:ring-accent/40'
                        : 'border-line bg-surface text-ink hover:bg-canvas hover:border-accent/50 cursor-pointer motion-safe:hover:-translate-y-0.5 focus-within:ring-2 focus-within:ring-accent/40'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="radio"
                      name="titleLevel"
                      value={String(option.level)}
                      checked={checked}
                      disabled={!unlocked}
                      onChange={() => {
                        if (!unlocked) return;
                        setSelectedTitle(option.level);
                        setSaveError(null);
                        setSavedNotice(null);
                      }}
                      className="accent-[#DB2777]"
                    />
                    <span className="truncate">
                      {option.label}
                      <span className="block text-[11px] font-normal text-ink-2 tabular-nums">
                        Mở ở Lv.{option.level}
                      </span>
                    </span>
                  </span>
                  {!unlocked && (
                    <Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-3" />
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Celebration Toggle */}
        <div className="rounded-2xl border border-line bg-canvas-2 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-sm font-bold text-ink flex items-center gap-1.5">
              <Sparkles aria-hidden="true" className="w-4 h-4 text-accent-text" />
              <span>Hiệu ứng chúc mừng sau phiên học</span>
            </span>
            <p id={celebrationHelpId} className="text-xs text-ink-2">
              Khi tắt hiệu ứng chúc mừng, thông báo lỗi lưu bài và lý do hiệu chỉnh vẫn luôn hiển thị rõ ràng.
            </p>
          </div>

          <label className="inline-flex items-center gap-3 min-h-[44px] shrink-0 cursor-pointer">
            <span className={`text-xs font-bold ${celebrationEnabled ? 'text-accent-text' : 'text-ink-2'}`}>
              {celebrationEnabled ? 'Đang bật' : 'Đang tắt'}
            </span>
            <span className="relative inline-flex shrink-0 items-center">
              <input
                type="checkbox"
                role="switch"
                aria-label="Hiệu ứng chúc mừng sau phiên học"
                aria-describedby={celebrationHelpId}
                checked={celebrationEnabled}
                onChange={(e) => {
                  setCelebrationEnabled(e.target.checked);
                  setSaveError(null);
                  setSavedNotice(null);
                }}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="h-6 w-11 rounded-full border border-line bg-tint transition-colors duration-200 peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow-xs transition-transform duration-200 peer-checked:translate-x-5"
              />
            </span>
          </label>
        </div>

        {saveError && (
          <div role="alert" data-motion-status="" className="flex items-start gap-2 rounded-xl border border-rose-fg/30 bg-rose-bg p-3 text-xs text-rose-fg">
            <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {savedNotice && (
          <div role="status" aria-live="polite" data-motion-status="" className="flex items-center gap-2 rounded-xl border border-ok-text/30 bg-ok-bg p-2.5 text-xs font-semibold text-ok-text">
            <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          aria-busy={saving || undefined}
          className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
        >
          <span>{saving ? 'Đang lưu...' : 'Lưu tùy chỉnh hồ sơ'}</span>
        </button>
      </form>
    </section>
  );
}

export default ProfileAppearance;
