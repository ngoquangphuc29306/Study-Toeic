// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  badgeGroupFixtures,
  loadedPersonalProgressFixture,
  profileAppearanceFixture,
} from '../__fixtures__/personalProgress.fixtures';
import {
  preLevelUpSessionResult,
  saveFailedSessionResult,
} from '../__fixtures__/sessionResult.fixtures';
import type {
  BadgeCollectionData,
  LearningHistoryPage,
  ProgressSection,
} from '../types';
import { PersonalWorkspace, type PersonalWorkspaceProps } from './PersonalWorkspace';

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

async function keyDown(element: HTMLElement, key: string) {
  await act(async () => {
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });
}

async function setInputValue(input: HTMLInputElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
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

const badgesFixture: BadgeCollectionData = {
  asOf: '2026-12-09T20:45:00+07:00',
  groups: badgeGroupFixtures,
  appearance: profileAppearanceFixture,
};

const historyFixture: LearningHistoryPage = {
  items: [
    {
      id: 'hist-level-6',
      kind: 'level',
      groupCode: 'level_journey',
      milestone: 6,
      achievedAt: '2026-12-09T20:15:42+07:00',
      validity: 'valid',
    },
    {
      id: 'hist-badge-streak-30',
      kind: 'badge',
      groupCode: 'streak_rhythm',
      milestone: 30,
      achievedAt: '2026-11-12T10:05:09+07:00',
      validity: 'valid',
    },
    {
      id: 'hist-badge-words-excluded',
      kind: 'badge',
      groupCode: 'words',
      milestone: 200,
      achievedAt: '2026-11-01T08:30:15+07:00',
      validity: 'excluded',
    },
  ],
  nextCursor: 'cursor-page-2',
};

function makeProps(
  overrides: Partial<PersonalWorkspaceProps> = {},
): PersonalWorkspaceProps {
  return {
    section: 'overview',
    onSectionChange: vi.fn(),
    progress: loadedPersonalProgressFixture,
    badges: badgesFixture,
    history: historyFixture,
    activity: preLevelUpSessionResult,
    hasActivity: false,
    loading: false,
    accessExpired: false,
    errors: {
      progress: null,
      badges: null,
      history: null,
      activity: null,
    },
    onRetry: vi.fn(),
    onPeriodChange: vi.fn(),
    onPause: vi.fn().mockResolvedValue(undefined),
    onContinueLearning: vi.fn(),
    onSaveGoal: vi.fn().mockResolvedValue(undefined),
    onSaveReminder: vi.fn().mockResolvedValue(undefined),
    onSaveBadges: vi.fn().mockResolvedValue(undefined),
    onSaveAppearance: vi.fn().mockResolvedValue(undefined),
    onLoadMoreHistory: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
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

describe('PersonalWorkspace (T13)', () => {
  it('supports accessible keyboard section navigation and only shows activity tab when hasActivity is true', async () => {
    const onSectionChange = vi.fn();
    dom = await mount(
      <PersonalWorkspace
        {...makeProps({
          section: 'overview',
          hasActivity: false,
          onSectionChange,
        })}
      />,
    );

    const tabsWithoutActivity = [
      ...dom.container.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ];
    expect(tabsWithoutActivity.map((t) => t.textContent?.trim())).toEqual([
      'Tổng quan',
      'Mục tiêu',
      'Huy hiệu và hồ sơ',
      'Lịch sử',
    ]);
    expect(tabsWithoutActivity[0].getAttribute('aria-selected')).toBe('true');
    expect(tabsWithoutActivity[0].tabIndex).toBe(0);
    expect(tabsWithoutActivity[1].tabIndex).toBe(-1);

    // ArrowRight moves focus & selects next tab ('goals')
    tabsWithoutActivity[0].focus();
    await keyDown(tabsWithoutActivity[0], 'ArrowRight');
    expect(onSectionChange).toHaveBeenLastCalledWith('goals');
    expect(document.activeElement).toBe(tabsWithoutActivity[1]);

    // End jumps to last tab ('history')
    await keyDown(tabsWithoutActivity[1], 'End');
    expect(onSectionChange).toHaveBeenLastCalledWith('history');
    expect(document.activeElement).toBe(tabsWithoutActivity[3]);

    // ArrowRight wraps to first tab ('overview')
    await keyDown(tabsWithoutActivity[3], 'ArrowRight');
    expect(onSectionChange).toHaveBeenLastCalledWith('overview');
    expect(document.activeElement).toBe(tabsWithoutActivity[0]);

    // ArrowLeft wraps to last tab ('history')
    await keyDown(tabsWithoutActivity[0], 'ArrowLeft');
    expect(onSectionChange).toHaveBeenLastCalledWith('history');
    expect(document.activeElement).toBe(tabsWithoutActivity[3]);

    // Home jumps back to first tab ('overview')
    await keyDown(tabsWithoutActivity[3], 'Home');
    expect(onSectionChange).toHaveBeenLastCalledWith('overview');
    expect(document.activeElement).toBe(tabsWithoutActivity[0]);

    // Enable hasActivity -> 5th tab appears
    await dom.render(
      <PersonalWorkspace
        {...makeProps({
          section: 'overview',
          hasActivity: true,
          onSectionChange,
        })}
      />,
    );
    const tabsWithActivity = [
      ...dom.container.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ];
    expect(tabsWithActivity.map((t) => t.textContent?.trim())).toEqual([
      'Tổng quan',
      'Mục tiêu',
      'Huy hiệu và hồ sơ',
      'Lịch sử',
      'Kết quả hoạt động',
    ]);
  });

  it('keeps settings components mounted while hidden so unsaved local drafts survive section switches', async () => {
    let currentSection: ProgressSection = 'goals';
    const baseProps = makeProps({ section: currentSection });

    dom = await mount(<PersonalWorkspace {...baseProps} section="goals" />);

    // Edit daily goal target input in GoalSettings without saving
    const dayTargetInput = dom.container.querySelector<HTMLInputElement>(
      'input[type="number"]',
    );
    expect(dayTargetInput).not.toBeNull();
    expect(dayTargetInput!.value).toBe('10');
    await setInputValue(dayTargetInput!, '25');
    expect(dayTargetInput!.value).toBe('25');

    // Switch to badges section and edit ProfileAppearance avatarFrame draft without saving
    currentSection = 'badges';
    await dom.render(<PersonalWorkspace {...baseProps} section={currentSection} />);

    const goalsPanel = dom.container.querySelector<HTMLElement>(
      '[data-workspace-panel="goals"]',
    );
    expect(goalsPanel?.hidden).toBe(true);

    const frame20Radio = dom.container.querySelector<HTMLInputElement>(
      'input[name="avatarFrame"][value="20"]',
    );
    expect(frame20Radio).not.toBeNull();
    expect(frame20Radio!.checked).toBe(false);
    await click(frame20Radio!);
    expect(frame20Radio!.checked).toBe(true);

    // Switch away to overview and history, then return to goals and badges
    await dom.render(<PersonalWorkspace {...baseProps} section="overview" />);
    await dom.render(<PersonalWorkspace {...baseProps} section="history" />);
    await dom.render(<PersonalWorkspace {...baseProps} section="goals" />);

    const restoredDayInput = dom.container.querySelector<HTMLInputElement>(
      'input[type="number"]',
    );
    expect(restoredDayInput?.value).toBe('25');

    await dom.render(<PersonalWorkspace {...baseProps} section="badges" />);
    const restoredFrame20 = dom.container.querySelector<HTMLInputElement>(
      'input[name="avatarFrame"][value="20"]',
    );
    expect(restoredFrame20?.checked).toBe(true);
  });

  it('removes all previous personal data and shows neutral return-to-app link when accessExpired is true', async () => {
    const props = makeProps({ section: 'overview', hasActivity: true });
    dom = await mount(<PersonalWorkspace {...props} />);

    // Confirm personal data was rendered before expiry
    expect(dom.container.textContent).toContain('185 XP');
    expect(dom.container.textContent).toContain('Lv.6');
    expect(dom.container.querySelectorAll('[role="tab"]').length).toBe(5);

    // Flip accessExpired to true
    await dom.render(<PersonalWorkspace {...props} accessExpired={true} />);

    const text = dom.container.textContent ?? '';
    expect(text).not.toContain('185 XP');
    expect(text).not.toContain('Lv.6');
    expect(text).not.toContain('Hành trình tích lũy');
    expect(text).not.toContain('hist-level-6');
    expect(dom.container.querySelectorAll('[role="tab"]')).toHaveLength(0);
    expect(dom.container.querySelectorAll('[role="tabpanel"]')).toHaveLength(0);

    const returnLink = dom.container.querySelector<HTMLAnchorElement>('a[href="/"]');
    expect(returnLink).not.toBeNull();
    expect(returnLink?.textContent).toContain('Quay về ứng dụng');
  });

  it('isolates missing progress errors without fabricating zeros while keeping other loaded sections usable', async () => {
    const onRetry = vi.fn();
    const props = makeProps({
      section: 'goals',
      progress: null,
      badges: badgesFixture,
      errors: {
        progress: 'Không thể tải tiến bộ cá nhân lúc này.',
        badges: null,
        history: null,
        activity: null,
      },
      onRetry,
    });

    dom = await mount(<PersonalWorkspace {...props} />);

    const goalsPanel = dom.container.querySelector<HTMLElement>(
      '[data-workspace-panel="goals"]',
    );
    expect(goalsPanel?.hidden).toBe(false);
    expect(goalsPanel?.textContent).toContain('Không thể tải tiến bộ cá nhân lúc này.');
    expect(goalsPanel?.querySelector('[role="alert"]')).not.toBeNull();
    expect(goalsPanel?.querySelector('input[type="number"]')).toBeNull();

    const retryBtn = [...goalsPanel!.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Thử tải lại'),
    );
    expect(retryBtn).toBeDefined();
    await click(retryBtn!);
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Switching to badges still works cleanly despite progress error
    await dom.render(<PersonalWorkspace {...props} section="badges" />);
    const badgesPanel = dom.container.querySelector<HTMLElement>(
      '[data-workspace-panel="badges"]',
    );
    expect(badgesPanel?.hidden).toBe(false);
    expect(badgesPanel?.textContent).toContain('Bộ sưu tập huy hiệu');
    expect(badgesPanel?.textContent).toContain('Khung đại diện & Danh hiệu');
  });

  it('renders private 90-day history with exact server timestamps, excluded correction status, and load-more callback', async () => {
    const onLoadMoreHistory = vi.fn().mockResolvedValue(undefined);
    const props = makeProps({
      section: 'history',
      history: historyFixture,
      onLoadMoreHistory,
    });

    dom = await mount(<PersonalWorkspace {...props} />);
    const historyPanel = dom.container.querySelector<HTMLElement>(
      '[data-workspace-panel="history"]',
    )!;
    const text = historyPanel.textContent ?? '';

    expect(text).toContain('Riêng tư · 90 ngày gần nhất');
    expect(text).toContain('Đạt Cấp độ 6');
    expect(text).toContain('Huy hiệu Nhịp học riêng — Mốc 30 ngày');
    expect(text).toContain('Huy hiệu Từng từ một — Mốc 200 từ/cụm');
    expect(text).toContain('Đã hiệu chỉnh · Không còn tính vào thành tích');
    expect(text).toContain('không còn được tính vào thành tích hiện tại');
    // No fake admin audit or engineering details
    expect(text).not.toMatch(/admin|T15|RPC|SQL/i);

    // Exact server timestamps preserved in <time dateTime> and formatted with seconds
    const timeNodes = [...historyPanel.querySelectorAll('time')];
    expect(timeNodes.map((n) => n.getAttribute('dateTime'))).toEqual([
      '2026-12-09T20:15:42+07:00',
      '2026-11-12T10:05:09+07:00',
      '2026-11-01T08:30:15+07:00',
    ]);
    expect(timeNodes[0].textContent).toContain('20:15:42');

    // Pagination button invokes onLoadMoreHistory
    const loadMoreBtn = [...historyPanel.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Tải thêm lịch sử'),
    );
    expect(loadMoreBtn).toBeDefined();
    await click(loadMoreBtn!);
    expect(onLoadMoreHistory).toHaveBeenCalledTimes(1);

    // When nextCursor is null, load-more button disappears
    await dom.render(
      <PersonalWorkspace
        {...props}
        history={{ ...historyFixture, nextCursor: null }}
      />,
    );
    const remainingLoadMore = [
      ...historyPanel.querySelectorAll<HTMLButtonElement>('button'),
    ].find((btn) => btn.textContent?.includes('Tải thêm lịch sử'));
    expect(remainingLoadMore).toBeUndefined();
    expect(historyPanel.textContent).toContain(
      'Đã hiển thị toàn bộ thành tích trong 90 ngày gần nhất.',
    );
  });

  it('renders activity view with activity-scope XP label, no save retry button, and independent loading/error states', async () => {
    const onRetry = vi.fn();
    const props = makeProps({
      section: 'activity',
      hasActivity: true,
      activity: preLevelUpSessionResult,
      onRetry,
    });

    dom = await mount(<PersonalWorkspace {...props} />);
    const activityPanel = dom.container.querySelector<HTMLElement>(
      '[data-workspace-panel="activity"]',
    )!;
    expect(activityPanel.hidden).toBe(false);
    expect(activityPanel.textContent).toContain('XP hoạt động');
    expect(activityPanel.textContent).not.toContain('XP phiên này');

    // Even if activity carries a retryable unsaved error DTO, workspace never offers save-retry
    await dom.render(
      <PersonalWorkspace {...props} activity={saveFailedSessionResult} />,
    );
    const retrySaveButtons = [
      ...activityPanel.querySelectorAll<HTMLButtonElement>('button'),
    ].filter((btn) => btn.textContent?.includes('Thử lưu lại'));
    expect(retrySaveButtons).toHaveLength(0);

    // Independent activity loading state
    await dom.render(
      <PersonalWorkspace {...props} activity={null} loading={true} />,
    );
    expect(activityPanel.querySelector('[aria-busy="true"]')).not.toBeNull();

    // Independent activity error state with retry
    await dom.render(
      <PersonalWorkspace
        {...props}
        activity={null}
        loading={false}
        errors={{ ...props.errors, activity: 'Chưa thể tải biên nhận hoạt động.' }}
      />,
    );
    expect(activityPanel.querySelector('[role="alert"]')?.textContent).toContain(
      'Chưa thể tải biên nhận hoạt động.',
    );
    const retryBtn = [...activityPanel.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Thử tải lại'),
    );
    expect(retryBtn).toBeDefined();
    await click(retryBtn!);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('respects prefers-reduced-motion when switching sections', async () => {
    stubReducedMotion(true);
    const fromToSpy = vi.spyOn(gsap, 'fromTo');
    const props = makeProps({ section: 'overview' });

    dom = await mount(<PersonalWorkspace {...props} />);
    fromToSpy.mockClear();

    await dom.render(<PersonalWorkspace {...props} section="history" />);
    expect(
      dom.container
        .querySelector('[data-workspace-state="active"]')
        ?.getAttribute('data-reduced-motion'),
    ).toBe('true');
    expect(fromToSpy).not.toHaveBeenCalled();
  });

  it('pins GoalSettings baseline and expectedRevision to settingsProgress when fresh progress has a newer remote dayGoal revision', async () => {
    const onSaveGoal = vi.fn().mockResolvedValue(undefined);
    const originalSettingsProgress = loadedPersonalProgressFixture;
    const freshRemoteProgress = {
      ...loadedPersonalProgressFixture,
      xp: 240,
      dayGoal: {
        ...loadedPersonalProgressFixture.dayGoal!,
        target: 20,
        revision: 5,
      },
    };

    dom = await mount(
      <PersonalWorkspace
        {...makeProps({
          section: 'goals',
          progress: freshRemoteProgress,
          settingsProgress: originalSettingsProgress,
          onSaveGoal,
        })}
      />,
    );

    // Overview summary still reflects fresh progress
    const overviewPanel = dom.container.querySelector<HTMLElement>(
      '[data-workspace-panel="overview"]',
    )!;
    expect(overviewPanel.textContent).toContain('240 XP');

    // GoalSettings stays pinned to original settingsProgress baseline
    const goalsPanel = dom.container.querySelector<HTMLElement>(
      '[data-workspace-panel="goals"]',
    )!;
    const dayTargetInput = goalsPanel.querySelector<HTMLInputElement>(
      'input[type="number"]',
    );
    expect(dayTargetInput).not.toBeNull();
    expect(dayTargetInput!.value).toBe('10');

    await setInputValue(dayTargetInput!, '25');
    expect(dayTargetInput!.value).toBe('25');

    const saveDayGoalBtn = [
      ...goalsPanel.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ].find((btn) => btn.textContent?.includes('Lưu mục tiêu ngày'));
    expect(saveDayGoalBtn).toBeDefined();

    await click(saveDayGoalBtn!);

    expect(onSaveGoal).toHaveBeenCalledTimes(1);
    expect(onSaveGoal).toHaveBeenCalledWith({
      periodKind: 'day',
      metric: 'active_minutes',
      target: 25,
      focus: null,
      repeatWeekly: false,
      action: 'set',
      expectedRevision: originalSettingsProgress.dayGoal!.revision,
    });
  });

  it('shows accessible privacy & support action outside tablist only when onPrivacy is provided, calls it, and hides when accessExpired', async () => {
    // Absent onPrivacy: button is not rendered and existing tabs are preserved
    dom = await mount(<PersonalWorkspace {...makeProps({ section: 'overview' })} />);

    const findPrivacyBtn = () =>
      [...dom!.container.querySelectorAll<HTMLButtonElement>('button')].find((btn) =>
        btn.textContent?.includes('Quyền riêng tư và hỗ trợ'),
      );

    expect(findPrivacyBtn()).toBeUndefined();
    expect(dom.container.querySelectorAll('[role="tab"]')).toHaveLength(4);

    // Provided onPrivacy: button renders in header outside tablist and invokes callback
    const onPrivacy = vi.fn();
    await dom.render(
      <PersonalWorkspace {...makeProps({ section: 'overview', onPrivacy })} />,
    );

    const privacyBtn = findPrivacyBtn();
    expect(privacyBtn).toBeDefined();
    expect(privacyBtn!.getAttribute('role')).toBeNull();
    const tablist = dom.container.querySelector('[role="tablist"]');
    expect(tablist).not.toBeNull();
    expect(tablist!.contains(privacyBtn!)).toBe(false);
    expect(dom.container.querySelectorAll('[role="tab"]')).toHaveLength(4);

    await click(privacyBtn!);
    expect(onPrivacy).toHaveBeenCalledTimes(1);

    // accessExpired: hides privacy action even when onPrivacy is provided
    await dom.render(
      <PersonalWorkspace
        {...makeProps({ section: 'overview', onPrivacy, accessExpired: true })}
      />,
    );

    expect(findPrivacyBtn()).toBeUndefined();
    expect(dom.container.textContent).not.toContain('Quyền riêng tư và hỗ trợ');
  });

  it('shows accessible community action next to privacy only when onCommunity is provided, calls it, and hides when accessExpired', async () => {
    // Absent onCommunity: button is not rendered and existing callers/tabs are preserved
    dom = await mount(<PersonalWorkspace {...makeProps({ section: 'overview' })} />);

    const findCommunityBtn = () =>
      [...dom!.container.querySelectorAll<HTMLButtonElement>('button')].find((btn) =>
        btn.textContent?.includes('Cộng đồng học tập'),
      );

    expect(findCommunityBtn()).toBeUndefined();
    expect(dom.container.querySelectorAll('[role="tab"]')).toHaveLength(4);

    // Provided onCommunity + onPrivacy: renders in header outside tablist and invokes callback
    const onCommunity = vi.fn();
    const onPrivacy = vi.fn();
    await dom.render(
      <PersonalWorkspace
        {...makeProps({ section: 'overview', onCommunity, onPrivacy })}
      />,
    );

    const communityBtn = findCommunityBtn();
    expect(communityBtn).toBeDefined();
    expect(communityBtn!.getAttribute('role')).toBeNull();
    const tablist = dom.container.querySelector('[role="tablist"]');
    expect(tablist).not.toBeNull();
    expect(tablist!.contains(communityBtn!)).toBe(false);
    expect(dom.container.querySelectorAll('[role="tab"]')).toHaveLength(4);

    await click(communityBtn!);
    expect(onCommunity).toHaveBeenCalledTimes(1);
    expect(onPrivacy).not.toHaveBeenCalled();

    // accessExpired: hides community action even when onCommunity is provided
    await dom.render(
      <PersonalWorkspace
        {...makeProps({
          section: 'overview',
          onCommunity,
          onPrivacy,
          accessExpired: true,
        })}
      />,
    );

    expect(findCommunityBtn()).toBeUndefined();
    expect(dom.container.textContent).not.toContain('Cộng đồng học tập');
  });
});
