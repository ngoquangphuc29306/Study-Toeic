// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LearningHall, type LearningHallProps } from './LearningHall';
import { hallEmptyFixture, hallPopulatedFixture } from './__fixtures__/community.fixtures';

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

function makeProps(overrides: Partial<LearningHallProps> = {}): LearningHallProps {
  return {
    data: hallPopulatedFixture,
    loading: false,
    error: null,
    onMore: vi.fn(),
    onRetry: vi.fn(),
    onRevoke: vi.fn().mockResolvedValue(undefined),
    onFilter: vi.fn(),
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

describe('LearningHall (U05)', () => {
  it('renders equal-weight Leaders and Journeys sections plus a distinct Records section', async () => {
    dom = await mount(<LearningHall {...makeProps()} />);

    const leaders = dom.container.querySelector('[data-hall-section="leaders"]');
    const journeys = dom.container.querySelector('[data-hall-section="journeys"]');
    const records = dom.container.querySelector('[data-hall-section="records"]');

    expect(leaders).not.toBeNull();
    expect(journeys).not.toBeNull();
    expect(records).not.toBeNull();

    expect(leaders!.textContent).toContain('Minh Anh');
    expect(leaders!.textContent).toContain('Kỳ tuần đã chốt');
    expect(journeys!.textContent).toContain('Gia Huy');
    expect(journeys!.textContent).toContain('Nhớ lại sau khoảng nghỉ');
    expect(records!.textContent).toContain('Thảo Vy');
    expect(records!.textContent).toContain('Kỷ lục có căn cứ');
  });

  it('invokes onFilter for journey groups, onRevoke for own cards, and onMore when nextCursor exists', async () => {
    const onFilter = vi.fn();
    const onRevoke = vi.fn().mockResolvedValue(undefined);
    const onMore = vi.fn();
    dom = await mount(<LearningHall {...makeProps({ onFilter, onRevoke, onMore })} />);

    const recallBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (btn) => btn.textContent?.trim() === 'Nhớ lại',
    );
    await click(recallBtn!);
    expect(onFilter).toHaveBeenCalledWith('recall');

    const revokeBtns = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].filter(
      (btn) => btn.textContent?.includes('Gỡ khỏi Đại sảnh'),
    );
    expect(revokeBtns.length).toBeGreaterThan(0);
    await click(revokeBtns[0]);
    expect(onRevoke).toHaveBeenCalledWith('hall-leader-2');

    const moreBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find((btn) =>
      btn.textContent?.includes('Xem thêm'),
    );
    await click(moreBtn!);
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it('shows honest empty states without inventing winners when all sections are empty', async () => {
    dom = await mount(<LearningHall {...makeProps({ data: hallEmptyFixture })} />);

    expect(dom.container.textContent).toContain(
      'Chưa có người dẫn đầu nào được công bố cho kỳ đã chốt.',
    );
    expect(dom.container.textContent).toContain(
      'Chưa có hành trình nào được chia sẻ trong nhóm này.',
    );
    expect(dom.container.textContent).toContain(
      'Chưa có kỷ lục nào đủ điều kiện xác nhận để công bố.',
    );
  });

  it('hides all identities when accessExpired or error is present', async () => {
    const onRetry = vi.fn();
    dom = await mount(<LearningHall {...makeProps({ accessExpired: true, onRetry })} />);

    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.textContent).not.toContain('Thảo Vy');
    expect(dom.container.textContent).toContain('Phiên truy cập Đại sảnh đã hết hạn');

    await dom.render(
      <LearningHall
        {...makeProps({
          accessExpired: false,
          error: 'Không thể tải dữ liệu Đại sảnh.',
          onRetry,
        })}
      />,
    );
    expect(dom.container.textContent).not.toContain('Minh Anh');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Không thể tải dữ liệu Đại sảnh.',
    );
  });
});
