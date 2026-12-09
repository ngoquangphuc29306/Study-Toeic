// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  levelUpSessionResult,
  pendingSessionResult,
  preLevelUpSessionResult,
  processingErrorSessionResult,
  saveFailedSessionResult,
  sessionResultFixtures,
} from '../__fixtures__/sessionResult.fixtures';
import type { SessionResult as SessionResultData } from '../types';
import { SessionResult } from './SessionResult';

async function mount(node: ReactNode) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const render = async (next: ReactNode) => {
    await act(async () => root.render(next));
  };
  await render(node);
  return {
    container,
    render,
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

async function click(element: HTMLElement) {
  await act(async () => {
    element.click();
  });
}

let dom: Awaited<ReturnType<typeof mount>> | null = null;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});

afterEach(async () => {
  if (dom) {
    await dom.unmount();
    dom = null;
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('SessionResult (U01)', () => {
  it('renders confirmed pre-level-up fixture (59 XP, Lv.1, 1 XP remaining)', async () => {
    dom = await mount(<SessionResult result={preLevelUpSessionResult} />);
    const text = dom.container.textContent ?? '';

    expect(text).toContain('Đã lưu bài học');
    expect(text).toContain('+2 XP');
    expect(text).toContain('59 XP');
    expect(text).toContain('Lv.1');
    expect(text).toContain('59/60 XP');
    expect(text).toContain('Còn thiếu 1 XP lên Lv.2');
    expect(text).not.toContain('Chúc mừng! Bạn đã đạt');

    const progressbar = dom.container.querySelector('[role="progressbar"]');
    expect(progressbar).not.toBeNull();
    expect(progressbar?.getAttribute('aria-valuenow')).toBe('59');
    expect(progressbar?.getAttribute('aria-valuemin')).toBe('0');
    expect(progressbar?.getAttribute('aria-valuemax')).toBe('60');
    expect(progressbar?.getAttribute('aria-valuetext')).toContain('59/60 XP');

    // Mobile-first responsive grid classes
    expect(dom.container.querySelector('.grid-cols-1.sm\\:grid-cols-2')).not.toBeNull();
  });

  it('renders confirmed 59 -> 60 level-up crossing (Lv.2, 0/80, 80 XP remaining)', async () => {
    dom = await mount(<SessionResult result={levelUpSessionResult} />);
    const text = dom.container.textContent ?? '';

    expect(text).toContain('+1 XP');
    expect(text).toContain('60 XP');
    expect(text).toContain('Lv.2');
    expect(text).toContain('0/80 XP');
    expect(text).toContain('Còn thiếu 80 XP lên Lv.3');
    expect(text).toContain('Chúc mừng! Bạn đã đạt Lv.2');

    const progressbar = dom.container.querySelector('[role="progressbar"]');
    expect(progressbar?.getAttribute('aria-valuenow')).toBe('0');
    expect(progressbar?.getAttribute('aria-valuemax')).toBe('80');

    const levelUpBanner = dom.container.querySelector('[role="status"]');
    expect(levelUpBanner).not.toBeNull();
    expect(levelUpBanner?.getAttribute('aria-live')).toBe('polite');
    expect(levelUpBanner?.textContent).toContain('Chúc mừng! Bạn đã đạt Lv.2');
  });

  it('uses server-provided level progress verbatim without recomputing the cost curve', async () => {
    const customServerResult: SessionResultData = {
      status: 'confirmed',
      reference: 'b1000000-0000-4000-8000-000000000099',
      asOf: '2026-12-09T21:00:00+07:00',
      lessonSaved: true,
      xp: {
        xpDelta: 5,
        totalXp: 500,
        leveledUp: false,
        levelProgress: {
          level: 3,
          xpIntoLevel: 12,
          xpToNextLevel: 38,
          totalXp: 500,
        },
      },
    };

    dom = await mount(<SessionResult result={customServerResult} />);
    const text = dom.container.textContent ?? '';

    expect(text).toContain('+5 XP');
    expect(text).toContain('500 XP');
    expect(text).toContain('Lv.3');
    expect(text).toContain('12/50 XP');
    expect(text).toContain('Còn thiếu 38 XP lên Lv.4');

    const progressbar = dom.container.querySelector('[role="progressbar"]');
    expect(progressbar?.getAttribute('aria-valuenow')).toBe('12');
    expect(progressbar?.getAttribute('aria-valuemax')).toBe('50');
  });

  it('hides all XP numbers and retry actions when pending', async () => {
    const onRetrySave = vi.fn();
    dom = await mount(
      <SessionResult result={pendingSessionResult} onRetrySave={onRetrySave} />,
    );
    const text = dom.container.textContent ?? '';

    expect(text).toContain('Đã lưu bài học · Đang cập nhật thành tích');
    expect(text).not.toMatch(/\d+\s*XP/i);
    expect(text).not.toMatch(/\+\d+/);
    expect(text).not.toMatch(/Lv\.\s*\d+/i);
    expect(dom.container.querySelector('[role="progressbar"]')).toBeNull();
    expect(dom.container.querySelectorAll('button')).toHaveLength(0);

    const statusRegion = dom.container.querySelector('[role="status"]');
    expect(statusRegion).not.toBeNull();
    expect(statusRegion?.getAttribute('aria-live')).toBe('polite');
  });

  it('never asks to redo a lesson or shows retry on saved post-commit processing error', async () => {
    const onRetrySave = vi.fn();
    dom = await mount(
      <SessionResult
        result={processingErrorSessionResult}
        onRetrySave={onRetrySave}
      />,
    );
    const text = dom.container.textContent ?? '';

    expect(text).toContain('Đã lưu bài học');
    expect(text).toContain('không cần làm lại bài học này');
    expect(text).toContain(processingErrorSessionResult.reference!);
    expect(text).not.toMatch(/\d+\s*XP/i);
    expect(text).not.toMatch(/Lv\.\s*\d+/i);
    expect(dom.container.querySelector('[role="progressbar"]')).toBeNull();
    expect(dom.container.querySelectorAll('button')).toHaveLength(0);

    // Even if a caller passes retryable: true with lessonSaved: true, never offer retry-save.
    await dom.render(
      <SessionResult
        result={{ ...processingErrorSessionResult, retryable: true }}
        onRetrySave={onRetrySave}
      />,
    );
    expect(dom.container.querySelectorAll('button')).toHaveLength(0);
    expect(onRetrySave).not.toHaveBeenCalled();
  });

  it('shows accessible retry button and calls onRetrySave for unsaved retryable error', async () => {
    const onRetrySave = vi.fn();
    dom = await mount(
      <SessionResult
        result={saveFailedSessionResult}
        onRetrySave={onRetrySave}
      />,
    );
    const text = dom.container.textContent ?? '';

    expect(text).toContain('Chưa lưu được bài học');
    expect(text).not.toMatch(/\d+\s*XP/i);
    expect(text).not.toMatch(/Lv\.\s*\d+/i);

    const alertRegion = dom.container.querySelector('[role="alert"]');
    expect(alertRegion).not.toBeNull();

    const retryButton = dom.container.querySelector<HTMLButtonElement>('button');
    expect(retryButton).not.toBeNull();
    expect(retryButton?.type).toBe('button');
    expect(retryButton?.textContent?.trim()).toBe('Thử lưu lại');
    expect(retryButton?.className).toContain('w-full');
    expect(retryButton?.className).toContain('min-h-[44px]');
    expect(retryButton?.className).toContain('focus-visible:ring-2');
    expect(retryButton?.className).toContain('scroll-my-4');

    // Accessible description links button to the error explanation
    const describedById = retryButton?.getAttribute('aria-describedby');
    expect(describedById).toBeTruthy();
    expect(document.getElementById(describedById!)?.textContent).toContain('thử lưu lại');

    // Keyboard accessibility: focusable native button without blocking Enter/Space
    retryButton!.focus();
    expect(document.activeElement).toBe(retryButton);
    const enterEvent = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      bubbles: true,
      cancelable: true,
    });
    await act(async () => {
      retryButton!.dispatchEvent(enterEvent);
    });
    expect(enterEvent.defaultPrevented).toBe(false);

    await click(retryButton!);
    expect(onRetrySave).toHaveBeenCalledTimes(1);

    // Busy/disabled state while retry is in flight
    await dom.render(
      <SessionResult
        result={saveFailedSessionResult}
        onRetrySave={onRetrySave}
        isRetrying
      />,
    );
    const busyButton = dom.container.querySelector<HTMLButtonElement>('button')!;
    expect(busyButton.disabled).toBe(true);
    expect(busyButton.getAttribute('aria-busy')).toBe('true');
    expect(busyButton.textContent?.trim()).toBe('Đang lưu lại...');
    await click(busyButton);
    expect(onRetrySave).toHaveBeenCalledTimes(1);
  });

  it('hides retry button when an unsaved error is not retryable', async () => {
    const nonRetryableError: SessionResultData = {
      status: 'error',
      reference: null,
      asOf: '2026-12-09T20:51:00+07:00',
      lessonSaved: false,
      errorCode: 'AUTH_REQUIRED',
      retryable: false,
      xp: null,
    };

    dom = await mount(
      <SessionResult result={nonRetryableError} onRetrySave={vi.fn()} />,
    );
    expect(dom.container.querySelector('[role="alert"]')).not.toBeNull();
    expect(dom.container.querySelectorAll('button')).toHaveLength(0);
  });

  it('renders every fixture with a labelled landmark and decorative icons hidden from screen readers', async () => {
    dom = await mount(<SessionResult result={sessionResultFixtures[0]} />);

    for (const fixture of sessionResultFixtures) {
      await dom.render(<SessionResult result={fixture} onRetrySave={vi.fn()} />);

      const section = dom.container.querySelector('section');
      expect(section).not.toBeNull();
      const headingId = section?.getAttribute('aria-labelledby');
      expect(headingId).toBeTruthy();
      expect(document.getElementById(headingId!)?.textContent?.trim()).toBeTruthy();
      expect(section?.getAttribute('data-session-result-status')).toBe(fixture.status);
      expect(section?.getAttribute('data-lesson-saved')).toBe(String(fixture.lessonSaved));

      const svgs = [...dom.container.querySelectorAll('svg')];
      expect(svgs.length).toBeGreaterThan(0);
      for (const svg of svgs) {
        expect(svg.getAttribute('aria-hidden')).toBe('true');
      }
    }
  });

  it('respects custom title and className props while keeping confirmed progress fill accurate', async () => {
    dom = await mount(
      <SessionResult
        result={preLevelUpSessionResult}
        title="Thành tích bài học"
        className="mt-4"
      />,
    );

    const section = dom.container.querySelector('section');
    expect(section?.className).toContain('mt-4');
    const headingId = section?.getAttribute('aria-labelledby');
    expect(document.getElementById(headingId!)?.textContent?.trim()).toBe('Thành tích bài học');

    const fillBar = dom.container.querySelector<HTMLElement>('[role="progressbar"] > div');
    expect(fillBar?.style.width).toBe('98%');
  });

  it('keeps default session XP label unchanged and switches to activity XP label when scope="activity"', async () => {
    dom = await mount(<SessionResult result={preLevelUpSessionResult} />);
    expect(dom.container.textContent).toContain('XP phiên này');
    expect(dom.container.textContent).not.toContain('XP hoạt động');

    await dom.render(
      <SessionResult result={preLevelUpSessionResult} scope="activity" />,
    );
    expect(dom.container.textContent).toContain('XP hoạt động');
    expect(dom.container.textContent).not.toContain('XP phiên này');
  });
});
