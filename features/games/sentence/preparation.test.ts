import { describe, expect, it } from 'vitest';
import { validateSentencePreparation } from './preparation';

describe('sentence preparation trust boundary', () => {
  const text = 'The manager checked the report.';
  const good = { chunks: ['The manager', 'checked', 'the report.'], orders: [[0, 1, 2]] };
  it('preserves exact source and valid alternate permutations', () => {
    expect(validateSentencePreparation(text, good)).toEqual(good);
    expect(validateSentencePreparation('We often review budgets.', {
      chunks: ['We', 'often', 'review budgets.'], orders: [[0, 1, 2], [0, 2, 1]],
    })?.orders).toHaveLength(2);
  });
  it('rejects invented text, bad indices and degenerate puzzles', () => {
    for (const p of [null, { ...good, orders: [[0, 0, 2]] }, { ...good, orders: [[0, 1, 3]] },
      { ...good, orders: [[0, 2, 1]] }, { chunks: [text], orders: [[0]] },
      { ...good, chunks: ['The manager', 'lost', 'the report.'] }])
      expect(validateSentencePreparation(text, p)).toBeNull();
  });
  it('retains duplicate chunks with separate IDs', () => {
    const p = { chunks: ['The', 'manager', 'checked', 'the', 'report.'], orders: [[0, 1, 2, 3, 4]] };
    expect(validateSentencePreparation(text, p)).toEqual(p);
  });
});
