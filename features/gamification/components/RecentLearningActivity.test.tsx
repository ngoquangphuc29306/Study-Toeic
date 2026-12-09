// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RecentLearningActivity,
  type RecentLearningActivityProps,
} from './RecentLearningActivity';
import {
  activityEmptyFixture,
  activityFeedFixture,
  personMe,
  personMinhAnh,
} from './__fixtures__/community.fixtures';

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

function makeProps(
  overrides: Partial<RecentLearningActivityProps> = {},
): RecentLearningActivityProps {
  return {
    data: activityFeedFixture,
    loading: false,
    error: null,
    onMore: vi.fn(),
    onRetry: vi.fn(),
    onRevoke: vi.fn().mockResolvedValue(undefined),
    accessExpired: false,
    ...overrides,
  };
}

let dom: Awaited<ReturnType<typeof mount>> | null = null;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubReducedMotion(true);
});

  it('expands locally hidden cards when the server has no further page', async () => {
    const data = { ...activityFeedFixture, nextCursor: null };
    const onMore = vi.fn();
    dom = await mount(<RecentLearningActivity {...makeProps({ data, onMore })} />);
    const before = dom.container.textContent;
    const button = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent === 'Xem thêm')!;
    await click(button);
    expect(dom.container.textContent).not.toEqual(before);
    expect(onMore).not.toHaveBeenCalled();
    expect([...dom.container.querySelectorAll('button')].some(item => item.textContent === 'Xem thêm')).toBe(false);
  });

afterEach(async () => {
  if (dom) {
    await dom.unmount();
    dom = null;
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('RecentLearningActivity (U05)', () => {
  it('renders a compact view of at most 5 distinct people in provided newest-first order with explicit More button', async () => {
    const onMore = vi.fn();
    dom = await mount(<RecentLearningActivity {...makeProps({ onMore })} />);

    const items = [...dom.container.querySelectorAll<HTMLLIElement>('li[data-activity-user]')];
    expect(items).toHaveLength(5);

    // Distinct people in newest order (Minh Anh's duplicate second item skipped; 6th distinct person excluded)
    const userIds = items.map((li) => li.getAttribute('data-activity-user'));
    expect(userIds).toEqual([
      'user-minh-anh',
      'user-me',
      'user-gia-huy',
      'user-thao-vy',
      'user-quoc-bao',
    ]);
    expect(new Set(userIds).size).toBe(5);
    expect(dom.container.textContent).not.toContain('Khánh Linh');

    // Explicit More pagination button
    const moreBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find((btn) =>
      btn.textContent?.includes('Xem thêm'),
    );
    expect(moreBtn).toBeDefined();
    await click(moreBtn!);
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it('allows revoking own activity card and does not expose revoke for other learners', async () => {
    const onRevoke = vi.fn().mockResolvedValue(undefined);
    dom = await mount(<RecentLearningActivity {...makeProps({ onRevoke })} />);

    const revokeBtns = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].filter(
      (btn) => btn.textContent?.includes('Gỡ thẻ'),
    );
    expect(revokeBtns).toHaveLength(1);
    await click(revokeBtns[0]);
    expect(onRevoke).toHaveBeenCalledWith('act-3');
  });

  it('hides all activity identities on accessExpired or error and handles empty state cleanly', async () => {
    dom = await mount(<RecentLearningActivity {...makeProps({ accessExpired: true })} />);
    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.textContent).toContain('Phiên xem hoạt động cộng đồng đã hết hạn');

    await dom.render(
      <RecentLearningActivity
        {...makeProps({
          accessExpired: false,
          error: 'Không thể tải bảng tin hoạt động.',
        })}
      />,
    );
    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Không thể tải bảng tin hoạt động.',
    );

    await dom.render(
      <RecentLearningActivity
        {...makeProps({
          data: activityEmptyFixture,
          error: null,
        })}
      />,
    );
    expect(dom.container.textContent).toContain(
      'Chưa có hoạt động nào được chia sẻ trong 7 ngày gần đây.',
    );
  });

  it('renders friendly Vietnamese label and count for grouped daily_milestones, clarifies whole-group revoke, and hides on privacy states', async () => {
    const onRevoke = vi.fn().mockResolvedValue(undefined);
    const groupedData = {
      asOf: '2026-12-09T17:30:00+07:00',
      items: [
        {
          id: 'agg-daily-me-2026-12-09',
          person: personMe,
          group: 'daily_milestones',
          milestone: null,
          value: 3,
          unit: 'mốc',
          achievedAt: '2026-12-09T16:50:00+07:00',
          publishedAt: '2026-12-09T17:00:00+07:00',
          asOf: '2026-12-09T17:30:00+07:00',
          isMine: true,
          kind: 'milestone' as const,
          period: null,
        },
        {
          id: 'agg-daily-other-2026-12-09',
          person: personMinhAnh,
          group: 'daily_milestones',
          milestone: null,
          value: 2,
          unit: 'mốc',
          achievedAt: '2026-12-09T15:20:00+07:00',
          publishedAt: '2026-12-09T15:30:00+07:00',
          asOf: '2026-12-09T17:30:00+07:00',
          isMine: false,
          kind: 'milestone' as const,
          period: null,
        },
      ],
      nextCursor: null,
    };

    dom = await mount(
      <RecentLearningActivity {...makeProps({ data: groupedData, onRevoke })} />,
    );

    expect(dom.container.textContent).toContain('Dấu mốc học tập');
    expect(dom.container.textContent).toContain('3 mốc');
    expect(dom.container.textContent).toContain('2 mốc');
    expect(dom.container.textContent).not.toContain('daily_milestones');

    // Own aggregate card exposes whole-group revoke copy + accessible label
    const revokeBtns = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].filter(
      (btn) => btn.textContent?.includes('Gỡ nhóm hoạt động'),
    );
    expect(revokeBtns).toHaveLength(1);
    expect(revokeBtns[0].getAttribute('aria-label')).toContain('toàn bộ nhóm hoạt động');
    expect(dom.container.textContent).toContain(
      'Gỡ sẽ ẩn toàn bộ nhóm hoạt động dấu mốc đã chia sẻ trong ngày này.',
    );

    await click(revokeBtns[0]);
    expect(onRevoke).toHaveBeenCalledWith('agg-daily-me-2026-12-09');

    // Privacy hide: accessExpired and error hide grouped identities and milestone group text
    await dom.render(
      <RecentLearningActivity
        {...makeProps({ data: groupedData, onRevoke, accessExpired: true })}
      />,
    );
    expect(dom.container.textContent).not.toContain('Lan Phương');
    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.textContent).not.toContain('Dấu mốc học tập');

    await dom.render(
      <RecentLearningActivity
        {...makeProps({
          data: groupedData,
          onRevoke,
          accessExpired: false,
          error: 'Không thể tải hoạt động nhóm.',
        })}
      />,
    );
    expect(dom.container.textContent).not.toContain('Lan Phương');
    expect(dom.container.textContent).not.toContain('Dấu mốc học tập');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Không thể tải hoạt động nhóm.',
    );
  });
});
