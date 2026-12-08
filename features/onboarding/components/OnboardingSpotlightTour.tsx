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
    const element = document.querySelector<HTMLElement>(selector);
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

  // Calculate anchored popover position when target is visible on desktop
  const hasSpotlight = Boolean(targetRect && viewport.width >= 640);
  const popoverStyle: React.CSSProperties | undefined =
    hasSpotlight && targetRect
      ? {
          position: 'fixed',
          top: Math.min(
            viewport.height - 280,
            Math.max(VIEWPORT_PADDING, targetRect.top + targetRect.height + 14)
          ),
          left: Math.min(
            viewport.width - CARD_WIDTH - VIEWPORT_PADDING,
            Math.max(
              VIEWPORT_PADDING,
              targetRect.left + targetRect.width / 2 - CARD_WIDTH / 2
            )
          ),
          width: CARD_WIDTH,
        }
      : undefined;

  return (
    <dialog ref={dialogRef} onCancel={() => onComplete()} style={{ margin: 0, maxWidth: 'none', maxHeight: 'none', width: '100vw', height: '100dvh', overscrollBehavior: 'contain' }}
      className="bg-transparent fixed inset-0 z-50"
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
            className="pointer-events-none fixed rounded-xl ring-2 ring-[#F472B6] transition-all duration-200"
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
          className="fixed inset-0 bg-[#2D1B24]/55 backdrop-blur-[2px]"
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
        <div className="pointer-events-auto w-full max-w-[360px] rounded-3xl border border-[#FBCFE8] bg-white p-5 shadow-[0_24px_60px_rgba(45,27,36,0.28)] space-y-4 animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] border border-[#FBCFE8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9D174D]">
              <Sparkles className="w-3 h-3 text-[#EC4899]" />
              {currentStep.badge}
            </span>

            <button
              type="button"
              onClick={onComplete}
              aria-label="Bỏ qua hướng dẫn"
              className="p-1.5 rounded-full text-[#7D6671] hover:bg-[#FFF1F2] hover:text-[#2D1B24] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="space-y-2">
            <h3
              id="onboarding-tour-title"
              className="text-base font-extrabold text-[#2D1B24] leading-snug"
            >
              {currentStep.title}
            </h3>
            <p className="text-xs sm:text-[13px] text-[#5C4952] leading-relaxed">
              {currentStep.description}
            </p>
            <p className="rounded-xl bg-[#FFF7FA] border border-[#FCE7F3] px-3 py-2 text-[11.5px] font-medium text-[#7D6671]">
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
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-2 text-xs font-bold text-[#9D174D] hover:bg-[#FCE7F3] transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#EC4899]" />
              <span>Xem ngay Prompt tạo Excel bằng AI</span>
            </button>
          )}

          {/* Step Dots + Controls */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#FCE7F3]">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {ONBOARDING_TOUR_STEPS.map((step, index) => (
                <span
                  key={step.id}
                  className={`h-1.5 rounded-full transition-all ${
                    index === stepIndex
                      ? 'w-5 bg-[#EC4899]'
                      : index < stepIndex
                      ? 'w-2 bg-[#F472B6]/60'
                      : 'w-1.5 bg-[#FCE7F3]'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {isFirstStep ? (
                <button
                  type="button"
                  onClick={onComplete}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#7D6671] hover:bg-[#FFF5F9] hover:text-[#2D1B24] transition-colors cursor-pointer"
                >
                  Bỏ qua
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#FCE7F3] text-xs font-bold text-[#2D1B24] hover:bg-[#FFF7FA] transition-colors cursor-pointer"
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
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2D1B24] hover:bg-[#3F2633] text-xs font-extrabold text-white transition-colors cursor-pointer"
              >
                {isLastStep ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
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
