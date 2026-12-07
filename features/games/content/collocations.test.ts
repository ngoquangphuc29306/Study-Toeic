import { describe, expect, it } from 'vitest';
import { formatCompletedCollocation, splitCollocationStem } from './collocations';

describe('collocations stem helpers', () => {
  it('splits a stem around its single blank placeholder and reconstructs the completed phrase', () => {
    expect(splitCollocationStem('revise the _____')).toEqual({
      before: 'revise the ',
      after: '',
    });
    expect(formatCompletedCollocation('revise the _____', 'schedule')).toBe(
      'revise the schedule',
    );
  });

  it('returns null for a stem with no blank or more than one blank', () => {
    expect(splitCollocationStem('revise the schedule')).toBeNull();
    expect(splitCollocationStem('_____ the _____')).toBeNull();
  });
});
