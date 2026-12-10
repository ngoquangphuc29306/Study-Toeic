// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LearningLeaderboard,
  type LearningLeaderboardProps,
} from './LearningLeaderboard';
import {
  leaderboardDistinctPodiumFixture,
  leaderboardEmptyNotParticipatingFixture,
  leaderboardFourTiedFirstFixture,
  leaderboardRegularityDayFixture,
  leaderboardTimeFixture,
  leaderboardUpdatingFixture,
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
  overrides: Partial<LearningLeaderboardProps> = {},
): LearningLeaderboardProps {
  return {
    data: leaderboardDistinctPodiumFixture,
    loading: false,
    error: null,
    onFilter: vi.fn(),
    onMore: vi.fn(),
    onRetry: vi.fn(),
    onPrivacy: vi.fn(),
    accessExpired: false,
    ...overrides,
  };
}

let dom: Awaited<ReturnType<typeof mount>> | null = null;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  stubReducedMotion(true);
});

afterEach(async () => {
  if (dom) {
    await dom.unmount();
    dom = null;
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('LearningLeaderboard (U05)', () => {
  it.each([
    ['time', leaderboardTimeFixture, '1 giờ 31 phút 5 giây'],
    ['regularity', leaderboardRegularityDayFixture, 'ngày chuỗi'],
  ] as const)('uses the same podium and personal layout for %s', async (_criterion, data, label) => {
    dom = await mount(<LearningLeaderboard {...makeProps({ data, criterion: data.criterion, period: data.period })} />);
    expect(dom.container.textContent).toContain(label);
    expect(dom.container.querySelector('[data-section="leaderboard-rankings"]')).not.toBeNull();
    expect(dom.container.querySelector('[data-section="personal-standing"]')).not.toBeNull();
    // Ties share a rank group, rather than inventing separate medal positions.
    expect(dom.container.querySelector('[data-layout="podium"], [data-layout="tie-groups"]')).not.toBeNull();
    expect(dom.container.querySelectorAll('.sr-only button')).toHaveLength(0);
  });
  it('defaults to XP and Week filters without emitting onFilter on mount, and emits on user click', async () => {
    const onFilter = vi.fn();
    dom = await mount(<LearningLeaderboard {...makeProps({ onFilter })} />);

    expect(onFilter).not.toHaveBeenCalled();

    const xpBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.trim() === 'XP',
    );
    const weekBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.trim() === 'Tuần này',
    );
    expect(xpBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(weekBtn?.getAttribute('aria-pressed')).toBe('true');

    const monthBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.trim() === 'Tháng này',
    );
    await click(monthBtn!);
    expect(onFilter).toHaveBeenCalledWith('xp', 'month');
  });

  it('renders personal standing + nearby peers AFTER Top 3 podium when personal rank is outside Top', async () => {
    dom = await mount(<LearningLeaderboard {...makeProps()} />);

    const personalSection = dom.container.querySelector('[data-section="personal-standing"]');
    const rankingsSection = dom.container.querySelector('[data-section="leaderboard-rankings"]');
    expect(personalSection).not.toBeNull();
    expect(rankingsSection).not.toBeNull();

    // The reference layout keeps the personal standing below the ranking.
    const positionMask = personalSection!.compareDocumentPosition(rankingsSection!);
    expect(positionMask & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();

    expect(personalSection!.textContent).toContain('#12');
    expect(personalSection!.textContent).toContain('Lan Phương');
    expect(personalSection!.textContent).toContain('Đức Trung');
    expect(personalSection!.textContent).toContain('Hải Nam');

    // Distinct 1/2/3 renders podium layout
    expect(dom.container.querySelector('[data-layout="podium"]')).not.toBeNull();
    expect(dom.container.querySelector('[data-layout="tie-groups"]')).toBeNull();
  });

  it('shows ALL 4 learners tied for 1st place in grouped tie cards instead of a 3-slot podium', async () => {
    dom = await mount(
      <LearningLeaderboard {...makeProps({ data: leaderboardFourTiedFirstFixture })} />,
    );

    expect(dom.container.querySelector('[data-layout="podium"]')).toBeNull();
    const tieGroups = dom.container.querySelector('[data-layout="tie-groups"]');
    expect(tieGroups).not.toBeNull();
    expect(tieGroups!.textContent).toContain('Đồng hạng 1 · 4 người');
    expect(tieGroups!.textContent).toContain('Minh Anh');
    expect(tieGroups!.textContent).toContain('Gia Huy');
    expect(tieGroups!.textContent).toContain('Thảo Vy');
    expect(tieGroups!.textContent).toContain('Quốc Bảo');
  });

  it('formats official time seconds into human-readable Vietnamese and matches regularity label to period filter', async () => {
    dom = await mount(
      <LearningLeaderboard
        {...makeProps({
          data: leaderboardTimeFixture,
          criterion: 'time',
          period: 'month',
        })}
      />,
    );

    expect(dom.container.textContent).toContain('1 giờ 31 phút 5 giây');
    expect(dom.container.textContent).toContain('1 giờ');
    expect(dom.container.textContent).toContain('15 phút 25 giây');
    expect(dom.container.textContent).toContain('45 giây');

    await dom.render(
      <LearningLeaderboard
        {...makeProps({
          data: leaderboardRegularityDayFixture,
          criterion: 'regularity',
          period: 'day',
        })}
      />,
    );
    expect(dom.container.textContent).toContain('Chuỗi hiện tại (hôm nay)');
    expect(dom.container.textContent).toContain('42 ngày chuỗi');

    await dom.render(
      <LearningLeaderboard
        {...makeProps({
          data: leaderboardRegularityDayFixture,
          criterion: 'regularity',
          period: 'all',
        })}
      />,
    );
    expect(dom.container.textContent).toContain('Chuỗi dài nhất');
  });

  it('hides all identities and ranks when accessExpired, updating, or error is active', async () => {
    const onRetry = vi.fn();
    dom = await mount(
      <LearningLeaderboard
        {...makeProps({
          data: leaderboardDistinctPodiumFixture,
          accessExpired: true,
          onRetry,
        })}
      />,
    );

    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.textContent).not.toContain('Lan Phương');
    expect(dom.container.textContent).toContain('Phiên truy cập bảng xếp hạng đã hết hạn');

    // Updating state also hides identities even if stale arrays exist in payload
    await dom.render(
      <LearningLeaderboard
        {...makeProps({
          data: leaderboardUpdatingFixture,
          accessExpired: false,
          onRetry,
        })}
      />,
    );
    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.textContent).not.toContain('Lan Phương');
    expect(dom.container.textContent).toContain('Bảng xếp hạng đang được cập nhật');

    // Untrusted error hides identities and shows alert + retry
    await dom.render(
      <LearningLeaderboard
        {...makeProps({
          data: leaderboardDistinctPodiumFixture,
          error: 'Không thể xác thực dữ liệu bảng xếp hạng.',
          onRetry,
        })}
      />,
    );
    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Không thể xác thực dữ liệu bảng xếp hạng.',
    );
    const retryBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Thử lại'),
    );
    await click(retryBtn!);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders calm empty and non-participating state without fake zeros or pressure', async () => {
    const onPrivacy = vi.fn();
    dom = await mount(
      <LearningLeaderboard
        {...makeProps({
          data: leaderboardEmptyNotParticipatingFixture,
          onPrivacy,
        })}
      />,
    );

    expect(dom.container.textContent).toContain('Bạn đang học ở chế độ riêng tư');
    expect(dom.container.textContent).toContain('Chưa có người học nào trong bảng kỳ này');
    expect(dom.container.textContent).not.toContain('#0');

    const privacyCta = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.includes('Mở cài đặt quyền riêng tư'),
    );
    await click(privacyCta!);
    expect(onPrivacy).toHaveBeenCalledTimes(1);
  });
});
