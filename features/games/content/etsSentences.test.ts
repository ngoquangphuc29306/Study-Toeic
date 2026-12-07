import { describe, expect, it } from 'vitest';
import {
  buildSentenceTiles,
  findBestMatchingOrder,
  formatSentenceFromOrder,
  isSentenceOrderAccepted,
} from './etsSentences';

describe('etsSentences (Phase 11.1 / 11.4)', () => {
  it('assigns unique IDs to duplicate-word tiles and accepts swapped identical tiles (Plan 11.4)', () => {
    const chunks = ['the', 'manager', 'checked', 'the', 'report.'];
    const tiles = buildSentenceTiles(chunks);
    expect(tiles.map((t) => t.id)).toEqual([0, 1, 2, 3, 4]);

    // Original order [0, 1, 2, 3, 4] and swapped duplicate "the" [3, 1, 2, 0, 4] are both valid
    expect(isSentenceOrderAccepted(chunks, [3, 1, 2, 0, 4], [[0, 1, 2, 3, 4]])).toBe(true);
    expect(formatSentenceFromOrder(chunks, [0, 1, 2, 3, 4])).toBe(
      'the manager checked the report.',
    );
  });

  it('accepts both approved adverb placements (Plan 11.4)', () => {
    const chunks = ['We', 'often', 'review', 'budgets.'];
    const validOrders = [
      [0, 1, 2, 3], // We often review budgets.
      [1, 0, 2, 3], // often We review budgets. (alternate approved order)
    ];
    expect(isSentenceOrderAccepted(chunks, [0, 1, 2, 3], validOrders)).toBe(true);
    expect(isSentenceOrderAccepted(chunks, [1, 0, 2, 3], validOrders)).toBe(true);
    expect(isSentenceOrderAccepted(chunks, [0, 2, 3, 1], validOrders)).toBe(false);
  });

  it('picks the closest valid order for per-tile reveal feedback', () => {
    const chunks = ['When', 'did', 'you', 'check', 'fire', 'the', 'last', 'alarms?'];
    const best = findBestMatchingOrder(
      chunks,
      [0, 1, 2, 3, 4, 5, 6, 7],
      [[0, 1, 2, 6, 3, 5, 4, 7]],
    );
    expect(best).toEqual([0, 1, 2, 6, 3, 5, 4, 7]);
  });
});
