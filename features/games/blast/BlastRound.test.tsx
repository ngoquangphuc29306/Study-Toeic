// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { BlastRound, parseBlastRoundPrompt } from './BlastRound';

describe('BlastRound (Phase 7)', () => {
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
  it('locks on the first shot so touching a target then pressing another key submits only once', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onShoot = vi.fn();
    const prompt = parseBlastRoundPrompt({
      meaning: 'cắt cỏ, xén cỏ',
      partOfSpeech: 'phrase',
      options: ['make repairs', 'access road', 'cut the grass', 'undergo renovation'],
    })!;

    const dom = await mount(
      <BlastRound
        round={1}
        prompt={prompt}
        selectedIndex={null}
        submitted={false}
        disabled={false}
        onShoot={onShoot}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('cắt cỏ, xén cỏ');
      const cannon = dom.container.querySelector('[data-blast-cannon="true"]');
      expect(cannon).not.toBeNull();
      expect(dom.container.querySelector('[data-blast-beam="true"]')).toBeNull();

      const targets = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>(
          '[role="group"][aria-label="Vùng bắn mục tiêu Word Blast"] button[aria-label^="Mục tiêu"]',
        ),
      );
      expect(targets).toHaveLength(4);

      // Click target 3 ("cut the grass", index 2)
      await click(targets[2]!);
      // Laser beam appears and cannon rotates toward the left-side target
      expect(dom.container.querySelector('[data-blast-beam="true"]')).not.toBeNull();
      expect(Number(cannon?.getAttribute('data-cannon-angle'))).toBeLessThan(0);

      // Immediately press key 1 afterward — must be ignored!
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', repeat: false }));
      });

      expect(onShoot).toHaveBeenCalledTimes(1);
      expect(onShoot).toHaveBeenCalledWith(2);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('allows toggling reduced motion mode and still playing normally', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onShoot = vi.fn();
    const prompt = parseBlastRoundPrompt({
      meaning: 'hóa đơn',
      partOfSpeech: 'noun',
      options: ['invoice', 'step', 'jar', 'cable'],
    })!;

    const dom = await mount(
      <BlastRound
        round={2}
        prompt={prompt}
        selectedIndex={null}
        submitted={false}
        disabled={false}
        onShoot={onShoot}
      />,
    );
    try {
      const toggleBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.includes('chuyển động'),
      )!;
      await click(toggleBtn);
      const arena = dom.container.querySelector('[role="group"][aria-label="Vùng bắn mục tiêu Word Blast"]')!;
      expect(arena.getAttribute('data-reduced-motion')).toBe('true');

      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', repeat: false }));
      });
      expect(onShoot).toHaveBeenCalledWith(1);
      expect(dom.container.querySelector('[data-blast-beam="true"]')).not.toBeNull();
      expect(
        Number(dom.container.querySelector('[data-blast-cannon="true"]')?.getAttribute('data-cannon-angle')),
      ).toBeGreaterThan(0);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('keeps one keydown listener across re-renders with a new onShoot identity (GameShell recreates it every ~250ms)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const firstOnShoot = vi.fn();
    const secondOnShoot = vi.fn();
    const prompt = parseBlastRoundPrompt({
      meaning: 'hóa đơn',
      partOfSpeech: 'noun',
      options: ['invoice', 'step', 'jar', 'cable'],
    })!;

    const dom = await mount(
      <BlastRound round={1} prompt={prompt} selectedIndex={null} submitted={false} disabled={false} onShoot={firstOnShoot} />,
    );
    try {
      const keydownAddsAfterMount = addSpy.mock.calls.filter((c) => c[0] === 'keydown').length;
      const keydownRemovesAfterMount = removeSpy.mock.calls.filter((c) => c[0] === 'keydown').length;

      // Simulate GameShell's 250ms countdown tick passing a brand-new onShoot closure.
      await dom.render(
        <BlastRound round={1} prompt={prompt} selectedIndex={null} submitted={false} disabled={false} onShoot={secondOnShoot} />,
      );

      expect(addSpy.mock.calls.filter((c) => c[0] === 'keydown')).toHaveLength(keydownAddsAfterMount);
      expect(removeSpy.mock.calls.filter((c) => c[0] === 'keydown')).toHaveLength(keydownRemovesAfterMount);

      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', repeat: false }));
      });
      expect(firstOnShoot).not.toHaveBeenCalled();
      expect(secondOnShoot).toHaveBeenCalledWith(0);
    } finally {
      await dom.unmount();
      addSpy.mockRestore();
      removeSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
