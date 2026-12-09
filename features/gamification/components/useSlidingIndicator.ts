'use client';

import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

interface Box { x: number; w: number }

/**
 * Tracks the active child of a segmented control so a single indicator can glide
 * under it. The container must be `position: relative`; the active child is
 * matched by `selector` (defaults to the ARIA selected/pressed state). The first
 * measurement is applied without a transition so nothing slides on mount.
 */
export function useSlidingIndicator<T extends HTMLElement = HTMLDivElement>(
  activeKey: string,
  selector = '[aria-selected="true"], [aria-pressed="true"]',
) {
  const containerRef = useRef<T | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [animate, setAnimate] = useState(false);

  const measure = useCallback(() => {
    const container = containerRef.current;
    const active = container?.querySelector<HTMLElement>(selector);
    if (!container || !active) return setBox(null);
    setBox(previous => previous && previous.x === active.offsetLeft && previous.w === active.offsetWidth
      ? previous : { x: active.offsetLeft, w: active.offsetWidth });
  }, [selector]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeKey, measure]);

  useLayoutEffect(() => {
    if (!box || animate) return;
    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, [box, animate]);

  const style: CSSProperties | undefined = box
    ? { width: box.w, transform: `translate3d(${box.x}px,0,0)` }
    : undefined;
  return { containerRef, indicatorStyle: style, indicatorAnimated: animate };
}
