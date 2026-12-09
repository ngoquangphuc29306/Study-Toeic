'use client';

import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';

interface AnimatedNumberProps {
  /** Confirmed value from the server. Never pass optimistic or pending values. */
  value: number;
  /** Optional start value so a freshly confirmed result counts up once on mount. */
  from?: number;
  format?: (value: number) => string;
  durationMs?: number;
  className?: string;
}

const defaultFormat = (value: number) => String(Math.round(value));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Counts from the previously shown value to `value`. The first render shows the
 * final value immediately so refreshes and reloads never replay an animation;
 * only a later change of a confirmed value is tweened. Reduced motion snaps.
 */
export function AnimatedNumber({ value, from, format = defaultFormat, durationMs = 600, className }: AnimatedNumberProps) {
  const reduced = usePrefersReducedMotion();
  const initial = reduced ? value : (from ?? value);
  const [shown, setShown] = useState(initial);
  const shownRef = useRef(initial);

  useEffect(() => {
    const from = shownRef.current;
    if (from === value) return;
    if (reduced || !Number.isFinite(from) || !Number.isFinite(value)) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const next = progress === 1 ? value : from + (value - from) * easeOut(progress);
      shownRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced, durationMs]);

  return <span className={className} data-animated-number="">{format(shown)}</span>;
}

export default AnimatedNumber;
