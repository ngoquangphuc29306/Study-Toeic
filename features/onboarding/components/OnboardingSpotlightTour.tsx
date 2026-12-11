'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { ArrowLeft, ArrowRight, Check, FileSpreadsheet, Sparkles, X } from 'lucide-react';
import { ONBOARDING_TOUR_STEPS } from '../data/aiExcelPrompt';

interface OnboardingSpotlightTourProps {
  isOpen: boolean;
  onComplete: () => void;
  onOpenAiExcelGuide?: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const CARD_WIDTH = 360;
const VIEWPORT_PADDING = 16;

export const OnboardingSpotlightTour: React.FC<OnboardingSpotlightTourProps> = ({
  isOpen,
  onComplete,
  onOpenAiExcelGuide,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  const [stepIndex, setStepIndex] = useState(0);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setStepIndex(0);
    }
  }

  const currentStep = ONBOARDING_TOUR_STEPS[stepIndex] ?? ONBOARDING_TOUR_STEPS[0];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === ONBOARDING_TOUR_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined') return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const selector = `[data-onboarding-target="${currentStep.target}"]`;
    // The sidebar and the phone tab bar can both carry a target; use the one that is on screen.
    const element = [...document.querySelectorAll<HTMLElement>(selector)]
      .find((candidate) => {
        const r = candidate.getBoundingClientRect();
        return r.width > 0 && r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight;
      }) ?? null;
    if (!element) {
      setTargetRect(null);
      return;
    }

    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      setTargetRect(null);
      return;
    }

    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }, [currentStep.target]);

  useEffect(() => {
    if (!isOpen) return;

    const rafId = window.requestAnimationFrame(measureTarget);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, measureTarget]);

  // Keyboard navigation: Escape skips, Left/Right navigates
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onComplete();
      } else if (event.key === 'ArrowRight') {
        if (isLastStep) {
          onComplete();
        } else {
          setStepIndex((prev) => Math.min(ONBOARDING_TOUR_STEPS.length - 1, prev + 1));
        }
      } else if (event.key === 'ArrowLeft' && !isFirstStep) {
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFirstStep, isLastStep, onComplete]);

  if (!isOpen) return null;

  // Smart anchored popover positioning:
  // - Right of Sidebar on desktop (never covers lower sidebar items)
  // - Above Bottom Tab Bar on mobile
  // - Centered fallback if target is off-screen
  const hasSpotlight = Boolean(targetRect);
  const isSidebarTarget = Boolean(
    targetRect && viewport.width >= 768 && targetRect.left < 280 && targetRect.top < viewport.height - 140
  );
  const isBottomBarTarget = Boolean(
    targetRect && targetRect.top > viewport.height - 140
  );
  const cardWidth = Math.min(CARD_WIDTH, viewport.width - VIEWPORT_PADDING * 2);

  let popoverStyle: React.CSSProperties | undefined;
  if (hasSpotlight && targetRect) {
    if (isSidebarTarget) {
      popoverStyle = {
        position: 'fixed',
        top: Math.min(
          viewport.height - 300,
          Math.max(VIEWPORT_PADDING, targetRect.top - 12)
        ),
        left: Math.min(
          viewport.width - cardWidth - VIEWPORT_PADDING,
          targetRect.left + targetRect.width + 18
        ),
        width: cardWidth,
      };
    } else if (isBottomBarTarget) {
      popoverStyle = {
        position: 'fixed',
        bottom: Math.max(VIEWPORT_PADDING, viewport.height - targetRect.top + 16),
        left: Math.min(
          viewport.width - cardWidth - VIEWPORT_PADDING,
          Math.max(
            VIEWPORT_PADDING,
            targetRect.left + targetRect.width / 2 - cardWidth / 2
          )
        ),
        width: cardWidth,
      };
    } else if (viewport.width >= 640) {
      popoverStyle = {
        position: 'fixed',
        top: Math.min(
          viewport.height - 300,
          Math.max(VIEWPORT_PADDING, targetRect.top + targetRect.height + 14)
        ),
        left: Math.min(
          viewport.width - cardWidth - VIEWPORT_PADDING,
          Math.max(
            VIEWPORT_PADDING,
            targetRect.left + targetRect.width / 2 - cardWidth / 2
          )
        ),
        width: cardWidth,
      };
    }
  }

  return (
    <dialog ref={dialogRef} onCancel={() => onComplete()} style={{ margin: 0, maxWidth: 'none', maxHeight: 'none', width: '100vw', height: '100dvh', overscrollBehavior: 'contain' }}
      className="onboarding-tour-dialog bg-transparent fixed inset-0 z-50"
      aria-labelledby="onboarding-tour-title"
    >
      {/* Backdrop or Spotlight Cutout */}
      {hasSpotlight && targetRect ? (
        <>
          <div
            className="fixed inset-0"
            onClick={onComplete}
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-xl ring-2 ring-accent transition-all duration-200"
            style={{
              top: targetRect.top - 5,
              left: targetRect.left - 6,
              width: targetRect.width + 12,
              height: targetRect.height + 10,
              boxShadow: '0 0 0 9999px rgba(45, 27, 36, 0.56)',
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          onClick={onComplete}
          aria-hidden="true"
        />
      )}

      {/* Tour Card */}
      <div
        className={
          hasSpotlight
            ? 'z-10'
            : 'fixed inset-0 z-10 flex items-center justify-center p-4 pointer-events-none'
        }
        style={popoverStyle}
      >
        <div className="pointer-events-auto w-full max-w-[360px] rounded-3xl border border-line bg-surface p-5 shadow-[0_24px_60px_rgba(45,27,36,0.28)] space-y-4 animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-tint border border-line px-2.5 py-0.5 text-[11px] font-extrabold text-accent-text">
              <Sparkles className="w-3 h-3 text-accent-text" />
              {currentStep.badge}
            </span>

            <button
              type="button"
              onClick={onComplete}
              aria-label="Bỏ qua hướng dẫn"
              className="p-1.5 rounded-full text-ink-2 hover:bg-tint hover:text-ink transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="space-y-2">
            <h3
              id="onboarding-tour-title"
              className="text-base font-extrabold text-ink leading-snug"
            >
              {currentStep.title}
            </h3>
            <p className="text-xs sm:text-[13px] text-ink-2 leading-relaxed">
              {currentStep.description}
            </p>
            <p className="rounded-xl bg-canvas-2 border border-line px-3 py-2 text-[11.5px] font-medium text-ink-2">
              💡 {currentStep.tip}
            </p>
          </div>

          {/* Quick shortcut to AI Excel Prompt on step 2 */}
          {currentStep.id === 'vocab' && onOpenAiExcelGuide && (
            <button
              type="button"
              onClick={() => {
                onComplete();
                onOpenAiExcelGuide();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-tint px-3 py-2 text-xs font-bold text-accent-text hover:bg-tint-2 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-accent-text" />
              <span>Xem ngay Prompt tạo Excel bằng AI</span>
            </button>
          )}

          {/* Step Dots + Controls */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {ONBOARDING_TOUR_STEPS.map((step, index) => (
                <span
                  key={step.id}
                  className={`h-1.5 rounded-full transition-all ${
                    index === stepIndex
                      ? 'w-5 bg-accent'
                      : index < stepIndex
                      ? 'w-2 bg-accent/60'
                      : 'w-1.5 bg-tint'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {isFirstStep ? (
                <button
                  type="button"
                  onClick={onComplete}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-ink-2 hover:bg-canvas-2 hover:text-ink transition-colors cursor-pointer"
                >
                  Bỏ qua
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-line text-xs font-bold text-ink hover:bg-canvas-2 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Trước</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (isLastStep) {
                    onComplete();
                  } else {
                    setStepIndex((prev) => Math.min(ONBOARDING_TOUR_STEPS.length - 1, prev + 1));
                  }
                }}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-ink hover:bg-ink/90 text-xs font-extrabold text-canvas transition-colors cursor-pointer"
              >
                {isLastStep ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-ok-text" />
                    <span>Bắt đầu học</span>
                  </>
                ) : (
                  <>
                    <span>Tiếp theo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
};
