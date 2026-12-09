// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  badgeGroupFixtures,
  level50BadgeGroupFixture,
} from '../__fixtures__/personalProgress.fixtures';
import { BadgeCollection } from './BadgeCollection';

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

describe('BadgeCollection (U03)', () => {
  it('renders all 10 learning groups + founder, distinguishes Level 100 from 50, and omits progressbar on unsupported recall/repair', async () => {
    dom = await mount(
      <BadgeCollection
        groups={badgeGroupFixtures}
        selectedBadges={['ach-level-100']}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const articles = dom.container.querySelectorAll('article[data-badge-group]');
    expect(articles).toHaveLength(11);

    const text = dom.container.textContent ?? '';
    expect(text).toContain('Hành trình tích lũy');
    expect(text).toContain('Nhịp học riêng');
    expect(text).toContain('Thời gian vun đắp');
    expect(text).toContain('Nhớ lại sau khoảng nghỉ');
    expect(text).toContain('Gỡ từng nút thắt');
    expect(text).toContain('Từng từ một');
    expect(text).toContain('Kết nối nghĩa');
    expect(text).toContain('Chơi để luyện');
    expect(text).toContain('Từng câu TOEIC');
    expect(text).toContain('Giữ lời với mình');
    expect(text).toContain('Người đồng hành đầu tiên');

    // No public toggle
    expect(dom.container.querySelector('input[role="switch"]')).toBeNull();
    expect(text).not.toMatch(/công khai hồ sơ|bật công khai/i);

    // Level 100 has distinct III_100 tier and 100 seal
    const levelCard = dom.container.querySelector('article[data-badge-group="level_journey"]')!;
    expect(levelCard.querySelector('[data-medal-tier="III_100"]')).not.toBeNull();
    expect(levelCard.querySelector('[data-level-100-seal="true"]')).not.toBeNull();
    expect(levelCard.textContent).toContain('Bậc III · Mốc 100');

    // Unsupported recall & repair show "Chưa hỗ trợ" and NO misleading 0/10 progressbar
    const recallCard = dom.container.querySelector('article[data-badge-group="recall"]')!;
    const repairCard = dom.container.querySelector('article[data-badge-group="repair"]')!;
    expect(recallCard.textContent).toContain('Chưa hỗ trợ');
    expect(repairCard.textContent).toContain('Chưa hỗ trợ');
    expect(recallCard.querySelector('[role="progressbar"]')).toBeNull();
    expect(repairCard.querySelector('[role="progressbar"]')).toBeNull();
    expect(recallCard.textContent).not.toContain('0/10');
    expect(repairCard.textContent).not.toContain('0/10');

    // Pending group shows "Đang xác nhận"
    const wordsCard = dom.container.querySelector('article[data-badge-group="words"]')!;
    expect(wordsCard.textContent).toContain('Đang xác nhận');

    // Re-render with Level 50 to verify distinction from Level 100
    await dom.render(
      <BadgeCollection
        groups={[level50BadgeGroupFixture, ...badgeGroupFixtures.slice(1)]}
        selectedBadges={[]}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    const level50Card = dom.container.querySelector('article[data-badge-group="level_journey"]')!;
    expect(level50Card.querySelector('[data-medal-tier="III"]')).not.toBeNull();
    expect(level50Card.querySelector('[data-level-100-seal="true"]')).toBeNull();
    expect(level50Card.textContent).toContain('Bậc III · Mốc 50');
  });

  it('enforces max 3 achieved badges and preserves draft when onSave rejects', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('Không thể lưu bộ sưu tập'));

    dom = await mount(
      <BadgeCollection
        groups={badgeGroupFixtures}
        selectedBadges={['ach-level-100', 'ach-streak-30']}
        onSave={onSave}
      />,
    );

    // Select a 3rd achieved badge (founder)
    const founderBtn = dom.container.querySelector<HTMLButtonElement>(
      'article[data-badge-group="founder"] button',
    )!;
    await click(founderBtn);
    expect(founderBtn.getAttribute('aria-pressed')).toBe('true');
    expect(dom.container.textContent).toContain('Đã chọn 3/3 huy hiệu');

    // 4th achieved badge button (active_time) must be disabled once 3 are selected
    const activeTimeBtn = dom.container.querySelector<HTMLButtonElement>(
      'article[data-badge-group="active_time"] button',
    )!;
    expect(activeTimeBtn.disabled).toBe(true);

    // Save -> rejects, draft selection of 3 badges must be preserved and error shown
    const saveBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes('Lưu huy hiệu nổi bật'),
    )!;
    await click(saveBtn);

    expect(onSave).toHaveBeenCalledWith(['ach-level-100', 'ach-streak-30', 'ach-founder-1']);
    expect(founderBtn.getAttribute('aria-pressed')).toBe('true');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Không thể lưu bộ sưu tập',
    );
  });

  it('respects prefers-reduced-motion on reveal and save notice, and uses transform-based progress bars', async () => {
    stubReducedMotion(true);
    const fromToSpy = vi.spyOn(gsap, 'fromTo');
    const onSave = vi.fn().mockResolvedValue(undefined);

    dom = await mount(
      <BadgeCollection
        groups={badgeGroupFixtures}
        selectedBadges={['ach-level-100']}
        onSave={onSave}
      />,
    );

    expect(dom.container.querySelector('section')?.getAttribute('data-reduced-motion')).toBe('true');

    const saveBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes('Lưu huy hiệu nổi bật'),
    )!;
    await click(saveBtn);

    expect(fromToSpy).not.toHaveBeenCalled();
    expect(dom.container.querySelector('[role="status"]')?.textContent).toContain(
      'Đã lưu lựa chọn huy hiệu nổi bật.',
    );

    const progressBars = [...dom.container.querySelectorAll<HTMLElement>('[role="progressbar"] > div')];
    expect(progressBars.length).toBeGreaterThan(0);
    expect(progressBars.every((bar) => bar.style.transform.startsWith('scaleX('))).toBe(true);
  });
});
