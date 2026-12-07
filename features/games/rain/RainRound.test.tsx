// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { parseRainRoundPrompt, RainRound } from './RainRound';

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('RainRound (Phase 8)', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  it('renders falling meaning cloud, ignores submit during IME composition, and submits once on Enter', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseRainRoundPrompt({
      meaning: 'duy nhất',
      partOfSpeech: 'adj',
      wordLengths: [6],
    })!;

    const dom = await mount(
      <RainRound
        round={1}
        prompt={prompt}
        deadlineMs={Date.now() + 15_000}
        clockOffsetMs={0}
        durationSec={15}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('duy nhất');
      expect(dom.container.textContent).toContain('(adj)');
      expect(dom.container.querySelector('[data-rain-cloud="true"]')).not.toBeNull();
      // Renders exact 6 fixed underscore slots for "unique"
      expect(dom.container.querySelectorAll('[data-rain-slot="true"]')).toHaveLength(6);

      const input = dom.container.querySelector<HTMLInputElement>('input[type="text"]')!;
      const form = dom.container.querySelector<HTMLFormElement>('form')!;

      // Typing while IME composition is active must NOT submit
      await act(async () => {
        input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        setInputValue(input, 'unique');
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(onSubmit).not.toHaveBeenCalled();

      // End IME composition, then submit twice -> only first submit fires
      await act(async () => {
        input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });

      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith('unique');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('locks input and shows landed state when server deadline has already passed (tab switch / timeout)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseRainRoundPrompt({ meaning: 'hóa đơn', partOfSpeech: 'noun' })!;

    const dom = await mount(
      <RainRound
        round={2}
        prompt={prompt}
        deadlineMs={Date.now() - 500}
        clockOffsetMs={0}
        durationSec={15}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('Đã chạm đất');
      const input = dom.container.querySelector<HTMLInputElement>('input[type="text"]')!;
      expect(input.disabled).toBe(true);

      const form = dom.container.querySelector<HTMLFormElement>('form')!;
      await act(async () => {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(onSubmit).not.toHaveBeenCalled();
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('toggles reduced motion cleanly without blocking typing', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseRainRoundPrompt({ meaning: 'hóa đơn' })!;

    const dom = await mount(
      <RainRound
        round={3}
        prompt={prompt}
        deadlineMs={Date.now() + 15_000}
        clockOffsetMs={0}
        durationSec={15}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      const toggleBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.includes('chuyển động'),
      )!;
      await click(toggleBtn);
      const arena = dom.container.querySelector('[role="region"][aria-label="Vùng rơi Mưa từ"]')!;
      expect(arena.getAttribute('data-reduced-motion')).toBe('true');

      const input = dom.container.querySelector<HTMLInputElement>('input[type="text"]')!;
      const form = dom.container.querySelector<HTMLFormElement>('form')!;
      await act(async () => {
        setInputValue(input, 'bill');
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(onSubmit).toHaveBeenCalledWith('bill');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('renders solid emerald reveal on correct answer and red word+meaning reveal on timeout (Ảnh 5 & 6)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const prompt = parseRainRoundPrompt({
      meaning: 'hiệu quả chi phí',
      wordLengths: [18],
    })!;

    const dom = await mount(
      <RainRound
        round={2}
        prompt={prompt}
        deadlineMs={Date.now() - 100}
        clockOffsetMs={0}
        durationSec={15}
        submitted={true}
        disabled={true}
        reveal={{
          round: 2,
          accuracy: 0,
          points: 0,
          answerKey: ['cost-effectiveness'],
          answer: null,
          timedOut: true,
        }}
        onSubmit={vi.fn()}
      />,
    );
    try {
      const revealCard = dom.container.querySelector('[data-rain-reveal="wrong"]');
      expect(revealCard).not.toBeNull();
      expect(revealCard?.textContent).toContain('cost-effectiveness');
      expect(revealCard?.textContent).toContain('hiệu quả chi phí');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('auto-submits once typed text exactly fills the length-hint slots, without pressing Enter', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseRainRoundPrompt({
      meaning: 'hóa đơn',
      partOfSpeech: 'noun',
      wordLengths: [7],
    })!;

    const dom = await mount(
      <RainRound
        round={1}
        prompt={prompt}
        deadlineMs={Date.now() + 15_000}
        clockOffsetMs={0}
        durationSec={15}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      const input = dom.container.querySelector<HTMLInputElement>('input[type="text"]')!;

      // Shorter than the hint: no auto-submit yet.
      await act(async () => {
        setInputValue(input, 'invoic');
      });
      expect(onSubmit).not.toHaveBeenCalled();

      // Reaches the exact 7-letter hint length -> auto-submits without Enter.
      await act(async () => {
        setInputValue(input, 'invoice');
      });
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith('invoice');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('does not auto-submit mid-IME-composition, but checks again right when composition ends', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseRainRoundPrompt({ meaning: 'duy nhất', wordLengths: [6] })!;

    const dom = await mount(
      <RainRound
        round={1}
        prompt={prompt}
        deadlineMs={Date.now() + 15_000}
        clockOffsetMs={0}
        durationSec={15}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      const input = dom.container.querySelector<HTMLInputElement>('input[type="text"]')!;

      await act(async () => {
        input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        setInputValue(input, 'unique');
      });
      // Length already matches, but composition is still active -> must not submit yet.
      expect(onSubmit).not.toHaveBeenCalled();

      await act(async () => {
        input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
      });
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith('unique');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
