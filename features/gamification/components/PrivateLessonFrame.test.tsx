// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PrivateLessonFrame,
  type PrivateLessonFrameProps,
} from './PrivateLessonFrame';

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
  overrides: Partial<PrivateLessonFrameProps> = {},
): PrivateLessonFrameProps {
  return {
    loading: false,
    error: null,
    empty: false,
    accessExpired: false,
    onRetry: vi.fn(),
    onBack: vi.fn(),
    children: (
      <div data-testid="lesson-content">
        <h2>Flashcard Lesson</h2>
        <p>Từ vựng bí mật: itinerary</p>
      </div>
    ),
    ...overrides,
  };
}

let dom: Awaited<ReturnType<typeof mount>> | null = null;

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

describe('PrivateLessonFrame', () => {
  it('renders children as-is in normal state and wires unobtrusive back-to-progress button', async () => {
    const onBack = vi.fn();
    const onRetry = vi.fn();
    dom = await mount(
      <PrivateLessonFrame {...makeProps({ onBack, onRetry })} />,
    );

    expect(
      dom.container.querySelector('[data-lesson-frame-state="ready"]'),
    ).not.toBeNull();
    expect(
      dom.container.querySelector('[data-testid="lesson-content"]')?.textContent,
    ).toContain('Từ vựng bí mật: itinerary');

    const buttons = [
      ...dom.container.querySelectorAll<HTMLButtonElement>('button'),
    ];
    expect(buttons).toHaveLength(1);
    expect(buttons[0].type).toBe('button');
    expect(buttons[0].textContent).toContain('Quay lại tiến bộ cá nhân');

    await click(buttons[0]);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('hides all previous lesson children when accessExpired becomes true and shows neutral back control', async () => {
    const onBack = vi.fn();
    const onRetry = vi.fn();
    const baseProps = makeProps({ onBack, onRetry });
    dom = await mount(<PrivateLessonFrame {...baseProps} />);

    expect(dom.container.textContent).toContain('Từ vựng bí mật: itinerary');

    await dom.render(
      <PrivateLessonFrame
        {...baseProps}
        accessExpired={true}
        loading={true}
        error="Lỗi cũ"
        empty={true}
      />,
    );

    const frame = dom.container.querySelector(
      '[data-lesson-frame-state="access-expired"]',
    );
    expect(frame).not.toBeNull();
    expect(
      dom.container.querySelector('[data-testid="lesson-content"]'),
    ).toBeNull();
    expect(dom.container.textContent).not.toContain('itinerary');
    expect(dom.container.textContent).not.toContain('Lỗi cũ');
    expect(dom.container.textContent).not.toMatch(
      /T13|RPC|SQL|XP|chuỗi|huy hiệu|FlashcardMode/i,
    );

    const buttons = [
      ...dom.container.querySelectorAll<HTMLButtonElement>('button'),
    ];
    expect(buttons).toHaveLength(1);
    expect(buttons[0].type).toBe('button');
    await click(buttons[0]);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('never renders old lesson children while loading and exposes polite busy status', async () => {
    const baseProps = makeProps();
    dom = await mount(<PrivateLessonFrame {...baseProps} />);
    expect(dom.container.textContent).toContain('itinerary');

    await dom.render(<PrivateLessonFrame {...baseProps} loading={true} />);

    expect(
      dom.container.querySelector('[data-lesson-frame-state="loading"]'),
    ).not.toBeNull();
    expect(
      dom.container.querySelector('[data-testid="lesson-content"]'),
    ).toBeNull();
    expect(dom.container.textContent).not.toContain('itinerary');

    const status = dom.container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status?.getAttribute('aria-busy')).toBe('true');
  });

  it('never renders old lesson children on error and wires retry and back callbacks', async () => {
    const onRetry = vi.fn();
    const onBack = vi.fn();
    const baseProps = makeProps({ onRetry, onBack });
    dom = await mount(<PrivateLessonFrame {...baseProps} />);
    expect(dom.container.textContent).toContain('itinerary');

    await dom.render(
      <PrivateLessonFrame
        {...baseProps}
        error="Không thể tải danh sách từ vựng lúc này."
      />,
    );

    expect(
      dom.container.querySelector('[data-lesson-frame-state="error"]'),
    ).not.toBeNull();
    expect(
      dom.container.querySelector('[data-testid="lesson-content"]'),
    ).toBeNull();
    expect(dom.container.textContent).not.toContain('itinerary');

    const alert = dom.container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(
      'Không thể tải danh sách từ vựng lúc này.',
    );

    const buttons = [
      ...dom.container.querySelectorAll<HTMLButtonElement>('button'),
    ];
    const retryBtn = buttons.find((b) =>
      b.textContent?.includes('Thử tải lại'),
    );
    const backBtn = buttons.find((b) =>
      b.textContent?.includes('Quay lại tiến bộ cá nhân'),
    );
    expect(retryBtn?.type).toBe('button');
    expect(backBtn?.type).toBe('button');

    await click(retryBtn!);
    await click(backBtn!);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows friendly empty state returning to personal progress with no fake stats', async () => {
    const onBack = vi.fn();
    dom = await mount(
      <PrivateLessonFrame {...makeProps({ empty: true, onBack })} />,
    );

    expect(
      dom.container.querySelector('[data-lesson-frame-state="empty"]'),
    ).not.toBeNull();
    expect(
      dom.container.querySelector('[data-testid="lesson-content"]'),
    ).toBeNull();

    const text = dom.container.textContent ?? '';
    expect(text).not.toMatch(/0\s*(XP|từ|phút|ngày)|chuỗi|huy hiệu|T13/i);

    const backBtn = dom.container.querySelector<HTMLButtonElement>('button');
    expect(backBtn?.type).toBe('button');
    expect(backBtn?.textContent).toContain('Quay lại tiến bộ cá nhân');
    await click(backBtn!);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('respects prefers-reduced-motion by skipping GSAP entrance animation', async () => {
    stubReducedMotion(true);
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    dom = await mount(
      <PrivateLessonFrame {...makeProps({ loading: true })} />,
    );

    expect(
      dom.container
        .querySelector('[data-lesson-frame-state="loading"]')
        ?.getAttribute('data-reduced-motion'),
    ).toBe('true');
    expect(fromToSpy).not.toHaveBeenCalled();
  });
});
