'use client';

import React, { useEffect, useId, useRef } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';

export interface PrivateLessonFrameProps {
  loading: boolean;
  error: string | null;
  empty: boolean;
  accessExpired: boolean;
  onRetry: () => void;
  onBack: () => void;
  children?: React.ReactNode;
}

type FrameState = 'access-expired' | 'loading' | 'error' | 'empty' | 'ready';

function resolveFrameState(
  props: Pick<PrivateLessonFrameProps, 'accessExpired' | 'loading' | 'error' | 'empty'>,
): FrameState {
  if (props.accessExpired) return 'access-expired';
  if (props.loading) return 'loading';
  if (props.error !== null) return 'error';
  if (props.empty) return 'empty';
  return 'ready';
}

export function PrivateLessonFrame({
  loading,
  error,
  empty,
  accessExpired,
  onRetry,
  onBack,
  children,
}: PrivateLessonFrameProps) {
  const headingId = useId();
  const stateCardRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  const frameState = resolveFrameState({ accessExpired, loading, error, empty });

  useEffect(() => {
    if (frameState === 'ready' || !stateCardRef.current) return;

    const ctx = gsap.context(() => {
      if (!stateCardRef.current) return;
      if (prefersReducedMotion) {
        gsap.set(stateCardRef.current, { clearProps: 'opacity,transform' });
        return;
      }

      gsap.fromTo(
        stateCardRef.current,
        { opacity: 0.72, y: motionTokens.distance.small },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
          clearProps: 'opacity,transform',
        },
      );
    }, stateCardRef);

    return () => ctx.revert();
  }, [frameState, prefersReducedMotion]);

  if (frameState === 'access-expired') {
    return (
      <section
        ref={stateCardRef}
        aria-labelledby={headingId}
        data-lesson-frame-state="access-expired"
        data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
        className="mx-auto max-w-2xl rounded-2xl border border-line bg-canvas-2 p-6 sm:p-8 text-left space-y-5"
      >
        <div role="status" aria-live="polite" className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-tint border border-line text-accent-text">
            <Lock aria-hidden="true" className="w-5 h-5" />
          </span>
          <div className="space-y-1.5">
            <h1
              id={headingId}
              className="text-lg sm:text-xl font-black tracking-tight text-ink"
            >
              Phiên học hiện không khả dụng
            </h1>
            <p className="text-sm text-ink-2 leading-relaxed">
              Phiên truy cập của bạn đã kết thúc hoặc nội dung này hiện không mở cho tài khoản đang dùng. Bạn có thể quay lại để tiếp tục.
            </p>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={onBack}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="w-4 h-4" />
            <span>Quay lại</span>
          </button>
        </div>
      </section>
    );
  }

  if (frameState === 'loading') {
    return (
      <section
        ref={stateCardRef}
        aria-labelledby={headingId}
        data-lesson-frame-state="loading"
        data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
        className="mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-5 sm:p-6 text-left space-y-4"
      >
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1
              id={headingId}
              className="text-base sm:text-lg font-bold tracking-tight text-ink"
            >
              Đang chuẩn bị bài học
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas-2 px-3 py-1 text-xs font-semibold text-accent-text">
              <RefreshCw
                aria-hidden="true"
                className="w-3.5 h-3.5 motion-safe:animate-spin"
              />
              <span>Đang tải...</span>
            </span>
          </div>

          <div className="space-y-3" aria-hidden="true">
            <div className="h-28 rounded-2xl bg-tint/75 motion-safe:animate-pulse" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-11 rounded-2xl bg-tint/60 motion-safe:animate-pulse" />
              <div className="h-11 rounded-2xl bg-tint/60 motion-safe:animate-pulse" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (frameState === 'error') {
    const safeErrorMessage =
      error && error.trim().length > 0
        ? error.trim()
        : 'Chưa thể tải bài học lúc này. Bạn có thể thử tải lại hoặc quay lại tiến bộ cá nhân.';

    return (
      <section
        ref={stateCardRef}
        aria-labelledby={headingId}
        data-lesson-frame-state="error"
        data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
        className="mx-auto max-w-2xl rounded-2xl border border-rose-fg/30 bg-canvas-2 p-6 sm:p-7 text-left space-y-5"
      >
        <div role="alert" className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-bg text-rose-fg">
            <AlertTriangle aria-hidden="true" className="w-5 h-5" />
          </span>
          <div className="space-y-1">
            <h1
              id={headingId}
              className="text-base sm:text-lg font-bold tracking-tight text-rose-fg"
            >
              Chưa thể mở bài học
            </h1>
            <p className="text-sm text-rose-fg leading-relaxed">
              {safeErrorMessage}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="w-4 h-4" />
            <span>Thử tải lại</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 py-2.5 text-sm font-bold text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="w-4 h-4" />
            <span>Quay lại tiến bộ cá nhân</span>
          </button>
        </div>
      </section>
    );
  }

  if (frameState === 'empty') {
    return (
      <section
        ref={stateCardRef}
        aria-labelledby={headingId}
        data-lesson-frame-state="empty"
        data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
        className="mx-auto max-w-2xl rounded-2xl border border-line bg-canvas-2 p-6 sm:p-8 text-left space-y-5"
      >
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-tint border border-line text-accent-text">
            <BookOpen aria-hidden="true" className="w-5 h-5" />
          </span>
          <div className="space-y-1.5">
            <h1
              id={headingId}
              className="text-lg sm:text-xl font-black tracking-tight text-ink"
            >
              Chưa có bài học nào sẵn sàng
            </h1>
            <p className="text-sm text-ink-2 leading-relaxed">
              Hiện chưa có nội dung từ vựng trong phiên ôn tập này. Bạn có thể quay lại trang tiến bộ cá nhân.
            </p>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={onBack}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="w-4 h-4" />
            <span>Quay lại tiến bộ cá nhân</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <div
      data-lesson-frame-state="ready"
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="w-full space-y-3"
    >
      <div className="flex items-center justify-start">
        <button
          type="button"
          onClick={onBack}
          className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface/90 px-3.5 py-2 text-xs sm:text-sm font-semibold text-accent-text hover:bg-tint hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-safe:transition-colors motion-reduce:transition-none cursor-pointer"
        >
          <ArrowLeft aria-hidden="true" className="w-4 h-4 shrink-0" />
          <span>Quay lại tiến bộ cá nhân</span>
        </button>
      </div>

      {children}
    </div>
  );
}
