// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  loadedPersonalProgressFixture,
  pendingPersonalProgressFixture,
  unknownBaselinePersonalProgressFixture,
} from '../__fixtures__/personalProgress.fixtures';
import { PersonalProgress } from './PersonalProgress';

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

describe('PersonalProgress (U02)', () => {
  it('replaces skeleton elements with confirmed controls but keeps confirmed DOM across period changes', async () => {
    stubReducedMotion(true);
    const callbacks = { onPeriodChange: vi.fn(), onPause: vi.fn(), onContinueLearning: vi.fn(), onRetry: vi.fn() };
    dom = await mount(<PersonalProgress {...callbacks} data={null} loading error={null} />);
    const skeleton = dom.container.querySelector('section');
    await dom.render(<PersonalProgress {...callbacks} data={loadedPersonalProgressFixture} loading={false} error={null} />);
    const confirmed = dom.container.querySelector('section');
    expect(confirmed).not.toBe(skeleton);
    expect(skeleton?.isConnected).toBe(false);
    await dom.render(<PersonalProgress {...callbacks} data={{ ...loadedPersonalProgressFixture, period: 'month' }} loading={false} error={null} />);
    expect(dom.container.querySelector('section')).toBe(confirmed);
  });

  it('prioritizes Continue Learning, renders server level progress, 5-min habit framing, heatmap legend, and independent charts', async () => {
    const onPeriodChange = vi.fn();
    const onPause = vi.fn().mockResolvedValue(undefined);
    const onContinueLearning = vi.fn();
    const onRetry = vi.fn();

    dom = await mount(
      <PersonalProgress
        data={loadedPersonalProgressFixture}
        loading={false}
        error={null}
        onPeriodChange={onPeriodChange}
        onPause={onPause}
        onContinueLearning={onContinueLearning}
        onRetry={onRetry}
      />,
    );

    const text = dom.container.textContent ?? '';
    expect(text).toContain('Tiếp tục học');
    expect(text).toContain('Mốc 5 phút chỉ là ngưỡng thói quen tối thiểu');
    expect(text).toContain('Lv.6');
    expect(text).toContain('90/160 XP');
    expect(text).toContain('Còn thiếu 70 XP lên Lv.7');
    expect(text).toContain('185 XP');
    expect(text).toContain('+35 XP so với cùng phần kỳ trước');
    expect(text).toContain('1 giờ 30 phút');
    expect(text).toContain('6 ngày');
    expect(text).toContain('14 ngày');
    expect(text).toContain('2 Freeze');
    expect(text).toContain('5/7 ngày thực học');
    // Independent charts explanation (never summed together)
    expect(text).toContain('không cộng gộp hai trục');
    expect(text).toContain('Theo hoạt động');
    expect(text).toContain('Theo trọng tâm học');
    // Text legend for heatmap states
    expect(text).toContain('Đã học');
    expect(text).toContain('Bảo vệ (Freeze)');
    expect(text).toContain('Bảo vệ sự cố');
    expect(text).toContain('Đang xác nhận');
    expect(text).toContain('Chưa rõ dữ liệu');
    // No community / social pressure
    expect(text).not.toMatch(/bảng xếp hạng|top 3|đại sảnh/i);

    // Continue learning CTA works and is keyboard-focusable
    const buttons = [...dom.container.querySelectorAll<HTMLButtonElement>('button')];
    const continueBtn = buttons.find((b) => b.textContent?.includes('Tiếp tục học'))!;
    continueBtn.focus();
    expect(document.activeElement).toBe(continueBtn);
    await click(continueBtn);
    expect(onContinueLearning).toHaveBeenCalledTimes(1);

    // Period controls invoke onPeriodChange
    const monthBtn = buttons.find((b) => b.textContent?.trim() === 'Tháng này')!;
    expect(monthBtn.getAttribute('aria-pressed')).toBe('false');
    await click(monthBtn);
    expect(onPeriodChange).toHaveBeenCalledWith('month');
  });

  it('never invents zero streak when baselineReady is false', async () => {
    dom = await mount(
      <PersonalProgress
        data={unknownBaselinePersonalProgressFixture}
        loading={false}
        error={null}
        onPeriodChange={vi.fn()}
        onPause={vi.fn().mockResolvedValue(undefined)}
        onContinueLearning={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    const text = dom.container.textContent ?? '';
    expect(text).toContain('Chưa xác định (chưa đủ dữ liệu nền)');
    expect(text).toContain('không hiển thị số 0 giả định');
    expect(text).toContain('Chưa có kỳ tương đương để so sánh');
    expect(text).not.toContain('Chuỗi hiện tại0 ngày');
  });

  it('handles pause callback with expectedVersion and reports error if onPause rejects', async () => {
    const onPause = vi.fn().mockRejectedValueOnce(new Error('Xung đột phiên bản tạm nghỉ'));

    dom = await mount(
      <PersonalProgress
        data={pendingPersonalProgressFixture}
        loading={false}
        error={null}
        onPeriodChange={vi.fn()}
        onPause={onPause}
        onContinueLearning={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    const textBefore = dom.container.textContent ?? '';
    expect(textBefore).toContain('đang chờ máy chủ đối soát');
    expect(textBefore).toContain('Tuần làm quen');

    const pauseBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.includes('Tiếp tục tính giờ học'),
    )!;
    await click(pauseBtn);

    expect(onPause).toHaveBeenCalledWith(false, 7);
    const alert = dom.container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Xung đột phiên bản tạm nghỉ');
  });

  it('renders loading and error states with retry callback', async () => {
    const onRetry = vi.fn();

    dom = await mount(
      <PersonalProgress
        data={null}
        loading={true}
        error={null}
        onPeriodChange={vi.fn()}
        onPause={vi.fn().mockResolvedValue(undefined)}
        onContinueLearning={vi.fn()}
        onRetry={onRetry}
      />,
    );
    expect(dom.container.querySelector('[aria-busy="true"]')).not.toBeNull();

    await dom.render(
      <PersonalProgress
        data={null}
        loading={false}
        error="Mất kết nối máy chủ"
        onPeriodChange={vi.fn()}
        onPause={vi.fn().mockResolvedValue(undefined)}
        onContinueLearning={vi.fn()}
        onRetry={onRetry}
      />,
    );
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain(
      'Mất kết nối máy chủ',
    );
    const retryBtn = [...dom.container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.includes('Thử tải lại'),
    )!;
    await click(retryBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('respects prefers-reduced-motion by skipping travel tweens and uses transform progress bars without per-cell heatmap animation', async () => {
    stubReducedMotion(true);
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    dom = await mount(
      <PersonalProgress
        data={loadedPersonalProgressFixture}
        loading={false}
        error={null}
        onPeriodChange={vi.fn()}
        onPause={vi.fn().mockResolvedValue(undefined)}
        onContinueLearning={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    const section = dom.container.querySelector('section');
    expect(section?.getAttribute('data-reduced-motion')).toBe('true');
    expect(fromToSpy).not.toHaveBeenCalled();

    // Progress bars use GPU scaleX transform instead of layout width transitions
    const progressBars = [...dom.container.querySelectorAll<HTMLElement>('[role="progressbar"] > div')];
    expect(progressBars.length).toBeGreaterThan(0);
    expect(progressBars.every((bar) => bar.style.transform.startsWith('scaleX('))).toBe(true);

    // Individual heatmap cells are not marked for per-cell reveal animation
    const heatmapCells = [...dom.container.querySelectorAll('ul[aria-label="Biểu đồ ngày học"] > li')];
    expect(heatmapCells.length).toBeGreaterThan(0);
    expect(heatmapCells.every((cell) => !cell.hasAttribute('data-motion-reveal'))).toBe(true);
  });
});
