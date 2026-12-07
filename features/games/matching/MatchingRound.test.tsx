// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import {
  applyMatchingPair,
  MatchingRound,
  parseMatchingRoundPrompt,
} from './MatchingRound';

describe('MatchingRound (Phase 6)', () => {
  it('validates 4 distinct words and meanings and prevents duplicate right pairings', () => {
    expect(
      parseMatchingRoundPrompt({
        left: ['a', 'a', 'c', 'd'],
        right: ['1', '2', '3', '4'],
      }),
    ).toBeNull();

    const first = applyMatchingPair([null, null, null, null], 0, 2);
    expect(first).toEqual([2, null, null, null]);

    // Pairing left 1 with right 2 cleanly unpairs left 0
    const reassigned = applyMatchingPair(first, 1, 2);
    expect(reassigned).toEqual([null, 2, null, null]);
  });

  it('saves incremental revisions per pair, allows editing before 4/4, and auto-finalizes at 4/4', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onSavePairs = vi.fn();
    const prompt = parseMatchingRoundPrompt({
      left: ['layover', 'depend on', 'enormous', 'shoulder'],
      right: ['quá cảnh', 'vai', 'rất lớn', 'phụ thuộc vào'],
    })!;

    const dom = await mount(
      <MatchingRound
        round={1}
        prompt={prompt}
        initialPairs={[null, null, null, null]}
        initialRevision={0}
        submitted={false}
        saving={false}
        onSavePairs={onSavePairs}
      />,
    );
    try {
      const leftBtns = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('[aria-label="Cột từ tiếng Anh"] button'),
      );
      const rightBtns = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('[aria-label="Cột nghĩa tiếng Việt"] button'),
      );
      expect(leftBtns).toHaveLength(4);
      expect(rightBtns).toHaveLength(4);
      expect(dom.container.textContent).toContain('0/4 cặp');

      // Pair 1: layover -> quá cảnh (rev 1, not complete)
      await click(leftBtns[0]!);
      await click(rightBtns[0]!);
      expect(onSavePairs).toHaveBeenLastCalledWith([0, null, null, null], 1, false);
      expect(dom.container.textContent).toContain('1/4 cặp');

      // Unpair left 0 by clicking it again (rev 2)
      await click(leftBtns[0]!);
      expect(onSavePairs).toHaveBeenLastCalledWith([null, null, null, null], 2, false);
      expect(dom.container.textContent).toContain('0/4 cặp');

      // Complete all 4 pairs -> rev 3, 4, 5, 6 (auto-finalizes on rev 6)
      await click(leftBtns[0]!);
      await click(rightBtns[0]!);
      await click(leftBtns[1]!);
      await click(rightBtns[3]!);
      await click(leftBtns[2]!);
      await click(rightBtns[2]!);
      await click(leftBtns[3]!);
      await click(rightBtns[1]!);

      expect(onSavePairs).toHaveBeenLastCalledWith([0, 3, 2, 1], 6, true);
      expect(dom.container.textContent).toContain('4/4 cặp');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
