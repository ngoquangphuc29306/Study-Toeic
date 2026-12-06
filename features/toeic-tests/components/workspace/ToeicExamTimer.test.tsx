// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { mount } from '../../../synonym-practice/components/test-utils/dom';
import { ToeicExamTimer } from './ToeicExamTimer';

it('renders Không giới hạn when deadlineAt is null', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicExamTimer
      session={{ deadlineAt: null, remainingSeconds: null, status: 'in_progress' }}
      serverOffset={0}
      mode="practice"
    />,
  );
  try {
    const timer = dom.container.querySelector('[aria-label="Không giới hạn thời gian"]');
    expect(timer?.textContent).toBe('Không giới hạn');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('ticks down every second with tabular-nums and shows warning style below 300s', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-06T10:00:00.000Z'));
  const deadlineAt = new Date('2026-12-06T10:05:01.000Z').toISOString();
  const dom = await mount(
    <ToeicExamTimer
      session={{ deadlineAt, remainingSeconds: 301, status: 'in_progress' }}
      serverOffset={0}
      mode="exam"
    />,
  );
  try {
    const el = dom.container.firstElementChild as HTMLElement;
    expect(el.textContent).toBe('05:01');
    expect(el.className).toContain('tabular-nums');
    expect(el.className).not.toContain('text-[#E11D48]');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(el.textContent).toBe('04:59');
    expect(el.className).toContain('text-[#E11D48]');
  } finally {
    await dom.unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it('fires onExpire exactly once when countdown hits 0', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-06T10:00:00.000Z'));
  const deadlineAt = new Date('2026-12-06T10:00:02.000Z').toISOString();
  const onExpire = vi.fn();
  const dom = await mount(
    <ToeicExamTimer
      session={{ deadlineAt, remainingSeconds: 2, status: 'in_progress' }}
      serverOffset={0}
      mode="exam"
      onExpire={onExpire}
    />,
  );
  try {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    const el = dom.container.firstElementChild as HTMLElement;
    expect(el.textContent).toBe('00:00');
    expect(onExpire).toHaveBeenCalledTimes(1);
  } finally {
    await dom.unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
