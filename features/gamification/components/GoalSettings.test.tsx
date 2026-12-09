// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  activeDayGoalFixture,
  activeWeekGoalFixture,
  defaultOffReminderFixture,
  orientationWeekGoalFixture,
  scheduledNextWeekGoalFixture,
} from '../__fixtures__/personalProgress.fixtures';
import type { LearningGoal } from '../types';
import { GoalSettings } from './GoalSettings';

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

async function selectOption(select: HTMLSelectElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    setter?.call(select, value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

let dom: Awaited<ReturnType<typeof mount>> | null = null;

function stubReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubReducedMotion(false);
});

afterEach(async () => {
  if (dom) {
    await dom.unmount();
    dom = null;
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('GoalSettings (U02)', () => {
  it('defaults to no enabled goals, disables unsupported new_words, and keeps reminder off with honest in-website explanation', async () => {
    dom = await mount(
      <GoalSettings
        dayGoal={null}
        weekGoal={null}
        nextWeekGoal={null}
        newWordsSupported={false}
        reminder={defaultOffReminderFixture}
        onSaveGoal={vi.fn().mockResolvedValue(undefined)}
        onSaveReminder={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const text = dom.container.textContent ?? '';
    expect(text).toContain('Chưa hỗ trợ');
    expect(text).toContain('không đảm bảo nhắc đúng phút khi đã đóng trang web');
    expect(text).toContain('tối đa 1 lần/ngày');

    const noneRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="dayGoalMode"][value="none"]',
    )!;
    const newWordsRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="dayGoalMode"][value="new_words"]',
    )!;
    expect(noneRadio.checked).toBe(true);
    expect(newWordsRadio.disabled).toBe(true);

    // Weekly switch and reminder switch both off by default
    const switches = [...dom.container.querySelectorAll<HTMLInputElement>('input[role="switch"]')];
    expect(switches.every((sw) => sw.checked === false)).toBe(true);
  });

  it('passes expectedRevision from nextWeekGoal on set, and from weekGoal on stop_repeat and cancel', async () => {
    const onSaveGoal = vi.fn().mockResolvedValue(undefined);

    dom = await mount(
      <GoalSettings
        dayGoal={activeDayGoalFixture}
        weekGoal={activeWeekGoalFixture}
        nextWeekGoal={scheduledNextWeekGoalFixture}
        newWordsSupported={true}
        reminder={defaultOffReminderFixture}
        onSaveGoal={onSaveGoal}
        onSaveReminder={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const buttons = [...dom.container.querySelectorAll<HTMLButtonElement>('button')];

    // 1. Save weekly goal -> uses nextWeekGoal.revision (5)
    const saveWeekBtn = buttons.find((b) => b.textContent?.includes('Lưu mục tiêu tuần'))!;
    await click(saveWeekBtn);
    expect(onSaveGoal).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        periodKind: 'week',
        metric: 'learning_days',
        action: 'set',
        expectedRevision: 5,
      }),
    );

    // 2. Stop repeat -> uses weekGoal.revision (3) and preserves current week
    const stopRepeatBtn = buttons.find((b) =>
      b.textContent?.includes('Tắt lặp lại (giữ tuần này)'),
    )!;
    await click(stopRepeatBtn);
    expect(onSaveGoal).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        periodKind: 'week',
        action: 'stop_repeat',
        expectedRevision: 3,
      }),
    );

    // 3. Cancel current week -> distinct action using weekGoal.revision (3)
    const cancelWeekBtn = buttons.find((b) =>
      b.textContent?.includes('Hủy mục tiêu tuần này'),
    )!;
    await click(cancelWeekBtn);
    expect(onSaveGoal).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        periodKind: 'week',
        action: 'cancel',
        expectedRevision: 3,
      }),
    );
  });

  it('preserves user selections and displays error when save fails, and distinguishes orientation week', async () => {
    const onSaveGoal = vi.fn().mockRejectedValue(new Error('Phiên bản mục tiêu đã cũ'));
    const onSaveReminder = vi.fn().mockRejectedValue(new Error('Lỗi lưu nhắc học'));

    dom = await mount(
      <GoalSettings
        dayGoal={null}
        weekGoal={orientationWeekGoalFixture}
        nextWeekGoal={null}
        newWordsSupported={true}
        reminder={defaultOffReminderFixture}
        onSaveGoal={onSaveGoal}
        onSaveReminder={onSaveReminder}
      />,
    );

    expect(dom.container.textContent).toContain('Tuần làm quen');

    // Select active_minutes for daily goal and submit -> fails, selection must remain
    const minutesRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="dayGoalMode"][value="active_minutes"]',
    )!;
    await click(minutesRadio);
    expect(minutesRadio.checked).toBe(true);

    const saveDayBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.includes('Lưu mục tiêu ngày'),
    )!;
    await click(saveDayBtn);

    expect(onSaveGoal).toHaveBeenCalledTimes(1);
    expect(minutesRadio.checked).toBe(true);
    expect(dom.container.textContent).toContain('Phiên bản mục tiêu đã cũ');

    // Enable reminder, choose Monday, submit -> fails, selections remain
    const reminderForm = dom.container.querySelector('form[aria-label="Cài đặt nhắc học trong trang web"]')!;
    const reminderSwitch = reminderForm.querySelector<HTMLInputElement>('input[role="switch"]')!;
    await click(reminderSwitch);
    expect(reminderSwitch.checked).toBe(true);

    const mondayBtn = reminderForm.querySelector<HTMLButtonElement>('button[aria-label="Thứ Hai"]')!;
    await click(mondayBtn);
    expect(mondayBtn.getAttribute('aria-pressed')).toBe('true');

    const saveReminderBtn = [...reminderForm.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.includes('Lưu cài đặt nhắc học'),
    )!;
    await click(saveReminderBtn);

    expect(onSaveReminder).toHaveBeenCalledWith({
      enabled: true,
      days: [1],
      time: '20:00',
      paused: false,
    });
    expect(reminderSwitch.checked).toBe(true);
    expect(mondayBtn.getAttribute('aria-pressed')).toBe('true');
    expect(reminderForm.querySelector('[role="alert"]')?.textContent).toContain(
      'Lỗi lưu nhắc học',
    );
  });

  it('uses expectedRevision 0 for weekly set when current weekGoal exists but nextWeekGoal is null, and emits canonical focus values', async () => {
    const onSaveGoal = vi.fn().mockResolvedValue(undefined);

    dom = await mount(
      <GoalSettings
        dayGoal={null}
        weekGoal={activeWeekGoalFixture}
        nextWeekGoal={null}
        newWordsSupported={true}
        reminder={defaultOffReminderFixture}
        onSaveGoal={onSaveGoal}
        onSaveReminder={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const weekForm = dom.container.querySelector('form[aria-label="Cài đặt mục tiêu tuần"]')!;
    const focusSelect = weekForm.querySelector<HTMLSelectElement>('select')!;
    const optionValues = [...focusSelect.options].map((opt) => opt.value);
    expect(optionValues).toEqual(['', 'vocabulary', 'grammar', 'listening', 'reading']);

    await selectOption(focusSelect, 'reading');
    expect(focusSelect.value).toBe('reading');

    const saveWeekBtn = [...weekForm.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes('Lưu mục tiêu tuần'),
    )!;
    await click(saveWeekBtn);

    expect(onSaveGoal).toHaveBeenCalledTimes(1);
    expect(onSaveGoal).toHaveBeenCalledWith(
      expect.objectContaining({
        periodKind: 'week',
        metric: 'learning_days',
        focus: 'reading',
        action: 'set',
        expectedRevision: 0,
      }),
    );
  });

  it('keeps an existing unsupported new_words goal from being silently cancelled on initial save, while allowing deliberate switch to minutes or none', async () => {
    const onSaveGoal = vi.fn().mockResolvedValue(undefined);
    const unsupportedWordGoal: LearningGoal = {
      id: 'goal-day-words-1',
      periodKind: 'day',
      startsOn: '2026-12-09',
      metric: 'new_words',
      target: 5,
      focus: null,
      repeatWeekly: false,
      status: 'active',
      revision: 4,
      progress: null,
      pending: false,
      completed: null,
    };

    dom = await mount(
      <GoalSettings
        dayGoal={unsupportedWordGoal}
        weekGoal={null}
        nextWeekGoal={null}
        newWordsSupported={false}
        reminder={defaultOffReminderFixture}
        onSaveGoal={onSaveGoal}
        onSaveReminder={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const dayForm = dom.container.querySelector('form[aria-label="Cài đặt mục tiêu ngày"]')!;
    const noneRadio = dayForm.querySelector<HTMLInputElement>(
      'input[name="dayGoalMode"][value="none"]',
    )!;
    const minutesRadio = dayForm.querySelector<HTMLInputElement>(
      'input[name="dayGoalMode"][value="active_minutes"]',
    )!;
    const newWordsRadio = dayForm.querySelector<HTMLInputElement>(
      'input[name="dayGoalMode"][value="new_words"]',
    )!;
    const saveDayBtn = [...dayForm.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes('Lưu mục tiêu ngày'),
    )!;

    // Initial state represents the existing new_words goal rather than silently switching to none
    expect(newWordsRadio.checked).toBe(true);
    expect(newWordsRadio.disabled).toBe(true);
    expect(noneRadio.checked).toBe(false);
    expect(dayForm.textContent).toContain('chưa xác định tiến độ');

    // Initial save must refuse unsupported update and must NOT silently cancel
    await click(saveDayBtn);
    expect(onSaveGoal).not.toHaveBeenCalled();
    expect(newWordsRadio.checked).toBe(true);
    expect(dayForm.querySelector('[role="alert"]')?.textContent).toContain(
      'Chưa hỗ trợ cập nhật mục tiêu từ mới',
    );

    // Deliberate switch to active_minutes succeeds
    await click(minutesRadio);
    expect(minutesRadio.checked).toBe(true);
    await click(saveDayBtn);
    expect(onSaveGoal).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        periodKind: 'day',
        metric: 'active_minutes',
        target: 10,
        action: 'set',
        expectedRevision: 4,
      }),
    );

    // Deliberate switch to none explicitly cancels the existing goal
    await click(noneRadio);
    expect(noneRadio.checked).toBe(true);
    await click(saveDayBtn);
    expect(onSaveGoal).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        periodKind: 'day',
        metric: 'new_words',
        action: 'cancel',
        expectedRevision: 4,
      }),
    );
  });

  it('respects prefers-reduced-motion on mount and save-status updates without resetting local drafts', async () => {
    stubReducedMotion(true);
    const fromToSpy = vi.spyOn(gsap, 'fromTo');
    const onSaveGoal = vi.fn().mockResolvedValue(undefined);

    dom = await mount(
      <GoalSettings
        dayGoal={null}
        weekGoal={null}
        nextWeekGoal={null}
        newWordsSupported={true}
        reminder={defaultOffReminderFixture}
        onSaveGoal={onSaveGoal}
        onSaveReminder={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(dom.container.querySelector('section')?.getAttribute('data-reduced-motion')).toBe('true');

    const minutesRadio = dom.container.querySelector<HTMLInputElement>(
      'input[name="dayGoalMode"][value="active_minutes"]',
    )!;
    await click(minutesRadio);
    const saveDayBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.includes('Lưu mục tiêu ngày'),
    )!;
    await click(saveDayBtn);

    expect(fromToSpy).not.toHaveBeenCalled();
    expect(minutesRadio.checked).toBe(true);
    expect(dom.container.querySelector('[role="status"]')?.textContent).toContain(
      'Đã lưu mục tiêu ngày.',
    );
  });
});
