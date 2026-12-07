'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, PauseCircle, PlayCircle, X } from 'lucide-react';
import { uniqueQuizLabels } from '@/lib/quiz/labels';
import type { RoundReveal } from '../types/reveal';

export interface BlastRoundPrompt {
  meaning: string;
  partOfSpeech?: string | null;
  options: readonly [string, string, string, string];
}

interface LaneConfig {
  side: 'left' | 'right';
  horizontalOffset: string;
  startTopPct: number;
  staticTopPct: number;
  fallDistancePx: number;
  fallbackX: number;
  fallbackY: number;
  pillClass: string;
  beamColor: string;
}

// Four staggered, non-overlapping lanes (alternating left/right) that fall
// smoothly from the top of the arena without ever overlapping each other
// or colliding with the centered cannon at the bottom.
const LANES: readonly [LaneConfig, LaneConfig, LaneConfig, LaneConfig] = [
  {
    side: 'left',
    horizontalOffset: '4%',
    startTopPct: 3,
    staticTopPct: 8,
    fallDistancePx: 170,
    fallbackX: 120,
    fallbackY: 56,
    pillClass:
      'from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] shadow-[0_8px_20px_rgba(37,99,235,0.34),inset_0_2px_1px_rgba(255,255,255,0.38)]',
    beamColor: '#3B82F6',
  },
  {
    side: 'right',
    horizontalOffset: '4%',
    startTopPct: 14,
    staticTopPct: 22,
    fallDistancePx: 155,
    fallbackX: 420,
    fallbackY: 96,
    pillClass:
      'from-[#A855F7] via-[#7C3AED] to-[#6D28D9] shadow-[0_8px_20px_rgba(124,58,237,0.34),inset_0_2px_1px_rgba(255,255,255,0.38)]',
    beamColor: '#8B5CF6',
  },
  {
    side: 'left',
    horizontalOffset: '9%',
    startTopPct: 29,
    staticTopPct: 44,
    fallDistancePx: 135,
    fallbackX: 145,
    fallbackY: 146,
    pillClass:
      'from-[#F43F5E] via-[#DB2777] to-[#BE185D] shadow-[0_8px_20px_rgba(219,39,119,0.34),inset_0_2px_1px_rgba(255,255,255,0.38)]',
    beamColor: '#EC4899',
  },
  {
    side: 'right',
    horizontalOffset: '5%',
    startTopPct: 43,
    staticTopPct: 58,
    fallDistancePx: 110,
    fallbackX: 395,
    fallbackY: 192,
    pillClass:
      'from-[#14B8A6] via-[#0D9488] to-[#0F766E] shadow-[0_8px_20px_rgba(13,148,136,0.34),inset_0_2px_1px_rgba(255,255,255,0.38)]',
    beamColor: '#14B8A6',
  },
];

interface ShotVisual {
  targetIndex: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  angleDeg: number;
  beamColor: string;
}

const REDUCED_MOTION_KEY = 'easytoeic.game.blast.reducedMotion';

function readStoredReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(REDUCED_MOTION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function parseBlastRoundPrompt(raw?: Record<string, unknown>): BlastRoundPrompt | null {
  if (!raw || typeof raw.meaning !== 'string' || !Array.isArray(raw.options)) return null;
  const meaning = raw.meaning.trim();
  const options = raw.options.map((item) => String(item ?? '').trim()).filter(Boolean);
  if (!meaning || options.length !== 4) return null;
  if (uniqueQuizLabels(options).length < 4) return null;
  return {
    meaning,
    partOfSpeech:
      typeof raw.partOfSpeech === 'string' && raw.partOfSpeech.trim()
        ? raw.partOfSpeech.trim()
        : null,
    options: [options[0]!, options[1]!, options[2]!, options[3]!],
  };
}

export function BlastRound({
  round,
  prompt,
  selectedIndex,
  submitted,
  disabled,
  durationSec = 10,
  reveal,
  onShoot,
}: {
  round: number;
  prompt: BlastRoundPrompt;
  selectedIndex: number | null;
  submitted: boolean;
  disabled: boolean;
  durationSec?: number;
  reveal?: RoundReveal | null;
  onShoot: (targetIndex: number) => void;
}) {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    readStoredReducedMotion(),
  );

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const barrelRef = useRef<HTMLDivElement | null>(null);
  const targetRefs = useRef<(HTMLButtonElement | null)[]>([null, null, null, null]);
  const lockedRoundRef = useRef<number | null>(null);

  const [shotIndex, setShotIndex] = useState<number | null>(selectedIndex);
  const [lockedRound, setLockedRound] = useState<number | null>(null);
  const [cannonAngle, setCannonAngle] = useState(0);
  const [shotVisual, setShotVisual] = useState<ShotVisual | null>(null);

  const isLocked = disabled || submitted || Boolean(reveal) || lockedRound === round;

  const measureShotGeometry = useCallback((index: number): ShotVisual => {
    const lane = LANES[index]!;
    const arenaEl = arenaRef.current;
    const targetEl = targetRefs.current[index];
    const arenaRect = arenaEl?.getBoundingClientRect();
    const targetRect = targetEl?.getBoundingClientRect();

    let x1 = 270;
    let y1 = 290;
    let x2 = lane.fallbackX;
    let y2 = lane.fallbackY;

    if (arenaRect && arenaRect.width > 0 && arenaRect.height > 0) {
      // Cannon pivot sits at bottom-center of the arena
      x1 = arenaRect.width / 2;
      y1 = arenaRect.height - 26;
      if (targetRect && targetRect.width > 0 && targetRect.height > 0) {
        x2 = targetRect.left - arenaRect.left + targetRect.width / 2;
        y2 = targetRect.top - arenaRect.top + targetRect.height / 2;
      }
    }

    const dx = x2 - x1;
    const dy = y2 - y1;
    // 0deg points straight up (-Y); positive rotates clockwise (right), negative counter-clockwise (left)
    const rawAngle = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const angleDeg = Math.max(-78, Math.min(78, rawAngle));

    return {
      targetIndex: index,
      x1,
      y1,
      x2,
      y2,
      angleDeg,
      beamColor: lane.beamColor,
    };
  }, []);

  const handleArenaPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (isLocked) return;
      const arenaEl = arenaRef.current;
      if (!arenaEl) return;
      const rect = arenaEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x1 = rect.width / 2;
      const y1 = rect.height - 26;
      const x2 = event.clientX - rect.left;
      const y2 = event.clientY - rect.top;
      const rawAngle = (Math.atan2(x2 - x1, -(y2 - y1)) * 180) / Math.PI;
      const angleDeg = Math.max(-78, Math.min(78, rawAngle));
      if (barrelRef.current) {
        barrelRef.current.style.transform = `translateX(-50%) rotate(${angleDeg}deg)`;
      }
      const cannonEl = arenaEl.querySelector('[data-blast-cannon="true"]');
      if (cannonEl) {
        cannonEl.setAttribute('data-cannon-angle', String(Math.round(angleDeg)));
      }
    },
    [isLocked],
  );

  const aimAtTarget = useCallback(
    (index: number) => {
      if (isLocked) return;
      const geom = measureShotGeometry(index);
      setCannonAngle(geom.angleDeg);
      if (barrelRef.current) {
        barrelRef.current.style.transform = `translateX(-50%) rotate(${geom.angleDeg}deg)`;
      }
    },
    [isLocked, measureShotGeometry],
  );

  const fireAt = useCallback(
    (index: number) => {
      if (disabled || submitted || lockedRoundRef.current === round) return;
      if (index < 0 || index >= 4) return;
      lockedRoundRef.current = round;
      setLockedRound(round);
      setShotIndex(index);

      const geom = measureShotGeometry(index);
      setCannonAngle(geom.angleDeg);
      setShotVisual(geom);

      onShoot(index);
    },
    [disabled, measureShotGeometry, onShoot, round, submitted],
  );

  // `fireAt` changes identity on parent re-renders; keep the latest in a ref so the
  // keydown listener stays attached for the entire round without churn.
  const fireAtRef = useRef(fireAt);
  useEffect(() => {
    fireAtRef.current = fireAt;
  }, [fireAt]);

  // Stable 1-4 keyboard shortcuts; first shot locks immediately and ignores repeats
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      const idx = Number(event.key) - 1;
      if (idx >= 0 && idx < 4) {
        event.preventDefault();
        fireAtRef.current(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleReducedMotion = () => {
    setReducedMotion((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(REDUCED_MOTION_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const activeShot = selectedIndex ?? shotIndex;

  return (
    <div className="mt-4 space-y-3">
      <style>{`
        @keyframes easytoeic-blast-fall {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(0, var(--blast-fall-y, 140px), 0); }
        }
        @keyframes easytoeic-blast-beam {
          0% { opacity: 0.95; stroke-width: 8; }
          60% { opacity: 0.9; stroke-width: 5; }
          100% { opacity: 0.25; stroke-width: 2; }
        }
        @keyframes easytoeic-blast-burst {
          0% { transform: scale(0.35); opacity: 1; }
          100% { transform: scale(2.1); opacity: 0; }
        }
      `}</style>

      {/* Vietnamese Target Meaning */}
      <div className="text-center">
        <h2 className="text-2xl font-black tracking-tight text-[#493B42] sm:text-3xl">
          {prompt.meaning}
        </h2>
        {prompt.partOfSpeech && (
          <p className="mt-1 text-xs font-semibold text-[#7A5969] sm:text-sm">
            ({prompt.partOfSpeech})
          </p>
        )}
      </div>

      {/* Falling-Target Grid Arena + Centered Rotatable Cannon */}
      <div
        ref={arenaRef}
        role="group"
        aria-label="Vùng bắn mục tiêu Word Blast"
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        onPointerMove={handleArenaPointerMove}
        className="relative h-[300px] overflow-hidden rounded-2xl border border-[#FBCFE8] bg-[#F8FAFC] sm:h-[320px]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.14) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {/* 4 Falling Word Pill Targets */}
        {prompt.options.map((word, idx) => {
          const lane = LANES[idx]!;
          const correctIdx = typeof reveal?.answerKey === 'number' ? reveal.answerKey : null;
          const isRevealing = Boolean(reveal && correctIdx !== null);
          const pickedIdx =
            typeof reveal?.answer === 'number' ? reveal.answer : activeShot;
          const isHitCorrect = isRevealing && idx === pickedIdx && idx === correctIdx;
          const isHitWrong = isRevealing && idx === pickedIdx && idx !== correctIdx;
          const isRevealCorrect = isRevealing && idx === correctIdx && idx !== pickedIdx;
          const isRevealDimmed = isRevealing && !isHitCorrect && !isHitWrong && !isRevealCorrect;
          const isShot = !isRevealing && activeShot === idx;

          const laneStyle: CSSProperties & { '--blast-fall-y'?: string } = {
            top: `${reducedMotion ? lane.staticTopPct : lane.startTopPct}%`,
            ...(lane.side === 'left'
              ? { left: lane.horizontalOffset }
              : { right: lane.horizontalOffset }),
            '--blast-fall-y': `${lane.fallDistancePx}px`,
            animationName: reducedMotion ? 'none' : 'easytoeic-blast-fall',
            animationDuration: `${Math.max(4, durationSec)}s`,
            animationTimingFunction: 'linear',
            animationFillMode: 'forwards',
            animationPlayState: isLocked ? 'paused' : 'running',
          };

          const pillColorClass = isRevealCorrect
            ? 'from-emerald-500 via-emerald-600 to-emerald-700 shadow-[0_8px_20px_rgba(16,185,129,0.4)]'
            : isHitWrong
              ? 'from-rose-500 via-red-600 to-red-700 shadow-[0_8px_20px_rgba(225,29,72,0.42)]'
              : lane.pillClass;

          return (
            <div
              key={`lane-${round}-${idx}`}
              data-blast-lane={idx}
              className="absolute z-10 max-w-[56%] will-change-transform"
              style={laneStyle}
            >
              <button
                ref={(el) => {
                  targetRefs.current[idx] = el;
                }}
                type="button"
                disabled={isLocked}
                onMouseEnter={() => aimAtTarget(idx)}
                onFocus={() => aimAtTarget(idx)}
                onClick={() => fireAt(idx)}
                aria-label={`Mục tiêu ${idx + 1}: ${word}`}
                data-blast-state={
                  isHitCorrect
                    ? 'hit-correct'
                    : isHitWrong
                      ? 'hit-wrong'
                      : isRevealCorrect
                        ? 'reveal-correct'
                        : 'idle'
                }
                className={`relative inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full bg-gradient-to-b px-3.5 py-2 text-left text-xs font-extrabold text-white transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] focus-visible:ring-offset-2 disabled:cursor-not-allowed sm:px-4 sm:text-sm ${pillColorClass} ${
                  isHitCorrect
                    ? 'scale-105 ring-4 ring-emerald-300/90'
                    : isRevealCorrect
                      ? 'scale-105 ring-4 ring-emerald-300/80'
                      : isHitWrong
                        ? 'ring-4 ring-rose-300/80'
                        : isRevealDimmed
                          ? 'opacity-40 grayscale-[35%]'
                          : isShot
                            ? 'scale-110 ring-4 ring-amber-300/90 brightness-110'
                            : isLocked
                              ? 'opacity-45'
                              : 'hover:scale-[1.04] active:scale-95'
                }`}
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-black/25 text-xs font-black">
                  {idx + 1}
                </span>
                {isHitCorrect ? (
                  <span className="inline-flex items-center gap-1 font-black text-amber-100 drop-shadow-xs">
                    +{reveal?.points ?? 0}
                    <Check className="h-4 w-4 text-white" aria-hidden="true" />
                  </span>
                ) : isHitWrong ? (
                  <span className="inline-flex items-center gap-1 font-black text-white">
                    Trượt!
                    <X className="h-4 w-4 text-white" aria-hidden="true" />
                  </span>
                ) : (
                  <>
                    <span className="truncate">{word}</span>
                    {isRevealCorrect && (
                      <Check className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
                    )}
                  </>
                )}
              </button>
            </div>
          );
        })}

        {/* Laser Bolt + Impact Burst SVG Overlay */}
        {shotVisual && (
          <svg
            aria-hidden="true"
            data-blast-beam="true"
            className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
          >
            <defs>
              <linearGradient id={`blast-bolt-${round}`} x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#F97316" />
                <stop offset="55%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#FFFFFF" />
              </linearGradient>
            </defs>

            {/* Outer glow beam */}
            <line
              x1={shotVisual.x1}
              y1={shotVisual.y1}
              x2={shotVisual.x2}
              y2={shotVisual.y2}
              stroke={shotVisual.beamColor}
              strokeWidth={12}
              strokeLinecap="round"
              opacity={0.35}
            />
            {/* Inner hot plasma bolt */}
            <line
              x1={shotVisual.x1}
              y1={shotVisual.y1}
              x2={shotVisual.x2}
              y2={shotVisual.y2}
              stroke={`url(#blast-bolt-${round})`}
              strokeWidth={5}
              strokeLinecap="round"
              style={
                reducedMotion
                  ? undefined
                  : { animation: 'easytoeic-blast-beam 260ms ease-out forwards' }
              }
            />
            {/* Muzzle flash at cannon */}
            <circle cx={shotVisual.x1} cy={shotVisual.y1} r={10} fill="#FDBA74" opacity={0.85} />
            {/* Impact hit flash & expanding ring on target */}
            <circle cx={shotVisual.x2} cy={shotVisual.y2} r={11} fill="#FEF08A" opacity={0.9} />
            <circle
              cx={shotVisual.x2}
              cy={shotVisual.y2}
              r={16}
              fill="none"
              stroke="#F97316"
              strokeWidth={3.5}
              style={
                reducedMotion
                  ? undefined
                  : {
                      transformOrigin: `${shotVisual.x2}px ${shotVisual.y2}px`,
                      animation: 'easytoeic-blast-burst 260ms ease-out forwards',
                    }
              }
            />
          </svg>
        )}

        {/* Centered 3D-Style Rotatable Cannon Turret at Bottom */}
        <div
          aria-hidden="true"
          data-blast-cannon="true"
          data-cannon-angle={Math.round(cannonAngle)}
          className="pointer-events-none absolute bottom-0 left-1/2 z-30 -translate-x-1/2"
        >
          <div className="relative h-[58px] w-[76px]">
            {/* Rotatable Barrel */}
            <div
              ref={barrelRef}
              className="absolute bottom-[16px] left-1/2 h-[38px] w-[14px] -translate-x-1/2 origin-bottom rounded-t-full border border-[#9A3412]/40 bg-gradient-to-r from-[#C2410C] via-[#FB923C] to-[#EA580C] shadow-[0_2px_6px_rgba(154,52,18,0.35)] will-change-transform"
              style={{
                transform: `translateX(-50%) rotate(${cannonAngle}deg) ${
                  shotVisual ? 'translateY(3px)' : ''
                }`,
              }}
            >
              {/* Barrel muzzle tip */}
              <div className="mx-auto mt-0.5 h-1.5 w-2.5 rounded-full bg-[#FFEDD5]/85" />
            </div>

            {/* 3D Dome Turret Base */}
            <div className="absolute bottom-0 left-1/2 h-[30px] w-[68px] -translate-x-1/2 rounded-t-full border-t border-x border-[#9A3412]/30 bg-gradient-to-b from-[#FB923C] via-[#EA580C] to-[#9A3412] shadow-[0_-2px_10px_rgba(234,88,12,0.35),inset_0_3px_5px_rgba(255,237,213,0.55)]">
              <div className="mx-auto mt-1.5 h-2 w-8 rounded-full bg-white/30 blur-[1px]" />
            </div>
          </div>
        </div>
      </div>

      {/* Controls Strip Outside Arena */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#9B8591]">
        <span>
          Nhấn{' '}
          <kbd className="rounded border border-[#FCE7F3] bg-[#FFF9FB] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9D174D]">
            1–4
          </kbd>{' '}
          hoặc chạm vào từ để súng bắn (1 phát duy nhất)
        </span>
        <button
          type="button"
          aria-pressed={reducedMotion}
          onClick={toggleReducedMotion}
          className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-[#FBCFE8] bg-white px-2.5 text-[11px] font-bold text-[#9D174D] hover:bg-[#FFF1F2]"
        >
          {reducedMotion ? (
            <>
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đã giảm chuyển động</span>
            </>
          ) : (
            <>
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Giảm chuyển động</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
