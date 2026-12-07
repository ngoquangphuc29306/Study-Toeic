// @vitest-environment jsdom
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { CollocationRound, parseCollocationRoundPrompt } from './CollocationRound';

describe('CollocationRound (Phase 9)', () => {
  it('renders phrase with blank and Vietnamese meaning quote, and locks on first choice via click or 1-4', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseCollocationRoundPrompt({
      stem: 'revise the _____',
      meaning: 'điều chỉnh lịch trình',
      options: ['history', 'noise', 'importance', 'schedule'],
    })!;

    const dom = await mount(
      <CollocationRound
        round={1}
        prompt={prompt}
        selectedIndex={null}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('revise the');
      expect(dom.container.textContent).toContain('“điều chỉnh lịch trình”');

      const btns = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('[role="group"] button'),
      );
      expect(btns).toHaveLength(4);

      // Click option 4 ("schedule", idx 3) then press key 1 -> only first click submits
      await click(btns[3]!);
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', repeat: false }));
      });
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith(3);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('fills the blank with the emerald correct word and highlights wrong choice on reveal (Ảnh 1 & 2)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const prompt = parseCollocationRoundPrompt({
      stem: 'subject to _____',
      meaning: 'phải được phê duyệt',
      options: ['details', 'health', 'approval', 'task'],
    })!;

    const dom = await mount(
      <CollocationRound
        round={2}
        prompt={prompt}
        selectedIndex={0}
        submitted={true}
        disabled={true}
        reveal={{
          round: 2,
          accuracy: 0,
          points: 0,
          answerKey: 2,
          answer: 0,
          timedOut: false,
        }}
        onSubmit={vi.fn()}
      />,
    );
    try {
      const filled = dom.container.querySelector('[data-collocation-filled="true"]');
      expect(filled?.textContent).toBe('approval');
      expect(
        dom.container.querySelector('[data-choice-state="correct"]')?.textContent,
      ).toContain('approval');
      expect(
        dom.container.querySelector('[data-choice-state="wrong"]')?.textContent,
      ).toContain('details');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
