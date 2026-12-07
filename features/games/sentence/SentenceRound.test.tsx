// @vitest-environment jsdom
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { parseSentenceRoundPrompt, SentenceRound } from './SentenceRound';

describe('SentenceRound (Phase 11)', () => {
  it('handles duplicate-word tiles without losing any tile, supports remove/reset, and submits on Enter or Nộp', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseSentenceRoundPrompt({
      chunks: ['the', 'cat', 'saw', 'the', 'dog.'],
      meaning: 'Con mèo đã nhìn thấy con chó.',
    })!;

    const dom = await mount(
      <SentenceRound
        round={1}
        prompt={prompt}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('“Con mèo đã nhìn thấy con chó.”');

      // Click all 5 tiles including both identical "the" tiles (IDs 0 and 3)
      for (const id of [0, 1, 2, 3, 4]) {
        const btn = dom.container.querySelector<HTMLButtonElement>(`[data-bank-tile="${id}"]`)!;
        await click(btn);
      }

      // All 5 tiles placed, remove tile 3 then re-add it
      expect(dom.container.querySelectorAll('[data-placed-tile]')).toHaveLength(5);
      const placed3 = dom.container.querySelector<HTMLButtonElement>('[data-placed-tile="3"]')!;
      await click(placed3);
      expect(dom.container.querySelectorAll('[data-placed-tile]')).toHaveLength(4);
      const bank3 = dom.container.querySelector<HTMLButtonElement>('[data-bank-tile="3"]')!;
      await click(bank3);
      expect(dom.container.querySelectorAll('[data-placed-tile]')).toHaveLength(5);

      // Press Enter to submit
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: false }));
      });
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith([0, 1, 2, 4, 3]);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('renders per-tile green/red status and full emerald sentence banner during reveal (Ảnh 3 & 4)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const prompt = parseSentenceRoundPrompt({
      chunks: ['When', 'did', 'you', 'check', 'fire', 'the', 'last', 'alarms?'],
      meaning: 'Lần gần nhất bạn kiểm tra chuông báo cháy là khi nào?',
    })!;

    const dom = await mount(
      <SentenceRound
        round={2}
        prompt={prompt}
        submitted={true}
        disabled={true}
        reveal={{
          round: 2,
          accuracy: 0,
          points: 0,
          answerKey: [[0, 1, 2, 6, 3, 5, 4, 7]],
          answer: [0, 1, 2, 3, 4, 5, 6, 7],
          timedOut: false,
        }}
        onSubmit={vi.fn()}
      />,
    );
    try {
      expect(dom.container.querySelectorAll('[data-tile-state="correct"]')).toHaveLength(5);
      expect(dom.container.querySelectorAll('[data-tile-state="wrong"]')).toHaveLength(3);
      expect(dom.container.querySelector('[data-sentence-correction="true"]')?.textContent).toBe(
        'When did you last check the fire alarms?',
      );
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
