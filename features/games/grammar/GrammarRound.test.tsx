// @vitest-environment jsdom
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { GrammarRound, parseGrammarRoundPrompt } from './GrammarRound';

describe('GrammarRound (Phase 10)', () => {
  it('renders Part 5 sentence with blank and locks on first pick via click or 1-4', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseGrammarRoundPrompt({
      stem: 'Because of a recent artwork donation, the Libsing Art Museum will soon be displaying a new _____ .',
      options: ['exhibits', 'exhibition', 'exhibited', 'exhibiting'],
    })!;

    const dom = await mount(
      <GrammarRound
        round={1}
        prompt={prompt}
        selectedIndex={null}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('Libsing Art Museum');
      const btns = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('[role="group"] button'),
      );
      expect(btns).toHaveLength(4);

      await click(btns[1]!);
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', repeat: false }));
      });
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith(1);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('fills the blank in emerald green and highlights correct + wrong options during reveal', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const prompt = parseGrammarRoundPrompt({
      stem: 'Because of a recent artwork donation, the Libsing Art Museum will soon be displaying a new _____ .',
      options: ['exhibits', 'exhibition', 'exhibited', 'exhibiting'],
    })!;

    const dom = await mount(
      <GrammarRound
        round={1}
        prompt={prompt}
        selectedIndex={2}
        submitted={true}
        disabled={true}
        reveal={{
          round: 1,
          accuracy: 0,
          points: 0,
          answerKey: 1,
          answer: 2,
          timedOut: false,
        }}
        onSubmit={vi.fn()}
      />,
    );
    try {
      expect(dom.container.querySelector('[data-grammar-filled="true"]')?.textContent).toBe(
        'exhibition',
      );
      expect(
        dom.container.querySelector('[data-choice-state="correct"]')?.textContent,
      ).toContain('exhibition');
      expect(
        dom.container.querySelector('[data-choice-state="wrong"]')?.textContent,
      ).toContain('exhibited');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
