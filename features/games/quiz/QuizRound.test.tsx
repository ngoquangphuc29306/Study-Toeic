// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { parseQuizRoundPrompt, QuizRound } from './QuizRound';

describe('QuizRound (Phase 5)', () => {
  it('rejects a pool with fewer than 4 distinct meanings', () => {
    expect(
      parseQuizRoundPrompt({
        word: 'invoice',
        partOfSpeech: 'noun',
        options: ['hóa đơn', 'Hóa đơn', 'biên lai', 'hợp đồng'],
      }),
    ).toBeNull();

    expect(
      parseQuizRoundPrompt({
        word: 'invoice',
        partOfSpeech: 'noun',
        options: ['hóa đơn', 'biên lai', 'hợp đồng', 'báo cáo'],
      }),
    ).not.toBeNull();
  });

  it('submits at most once per round even when holding a key or double clicking', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSubmit = vi.fn();
    const prompt = parseQuizRoundPrompt({
      word: 'trigger',
      partOfSpeech: 'verb',
      phonetic: '/ˈtrɪɡər/',
      options: ['gây ra', 'lãng phí', 'trì hoãn', 'giữ lại'],
    })!;

    const dom = await mount(
      <QuizRound
        round={1}
        prompt={prompt}
        selectedIndex={null}
        submitted={false}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('trigger');
      expect(dom.container.textContent).toContain('(verb) · /ˈtrɪɡər/');

      // Repeated keydown is ignored
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', repeat: true }));
      expect(onSubmit).not.toHaveBeenCalled();

      // First valid keydown submits once
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', repeat: false }));
      // Second keydown / button click in same round is ignored
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', repeat: false }));
      const firstBtn = dom.container.querySelector<HTMLButtonElement>(
        '[role="group"][aria-label="Chọn nghĩa tiếng Việt"] button',
      )!;
      await click(firstBtn);

      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveBeenCalledWith(1);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
