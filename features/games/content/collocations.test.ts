import { describe, expect, it } from 'vitest';
import {
  formatCompletedCollocation,
  splitCollocationStem,
  validateCollocationItem,
} from './collocations';

describe('collocations content validation (Phase 9.1–9.4)', () => {
  it('accepts a valid collocation with single blank, meaning, and 4 distinct unambiguous options', () => {
    const result = validateCollocationItem({
      stem: 'revise the _____',
      meaning: 'điều chỉnh lịch trình',
      options: ['history', 'noise', 'importance', 'schedule'],
      answerIndex: 3,
      knownValidAnswers: ['schedule'],
    });
    expect(result.eligible).toBe(true);
    expect(splitCollocationStem('revise the _____')).toEqual({
      before: 'revise the ',
      after: '',
    });
    expect(formatCompletedCollocation('revise the _____', 'schedule')).toBe(
      'revise the schedule',
    );
  });

  it('rejects collocations missing Vietnamese meaning (Plan 9.4)', () => {
    const result = validateCollocationItem({
      stem: 'subject to _____',
      meaning: '   ',
      options: ['details', 'health', 'approval', 'task'],
      answerIndex: 2,
    });
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('missing_meaning');
  });

  it('rejects collocations where a distractor is also a valid answer for the same phrase (Plan 9.4)', () => {
    const result = validateCollocationItem({
      stem: '_____ a decision',
      meaning: 'đưa ra quyết định',
      options: ['make', 'reach', 'sleep', 'run'],
      answerIndex: 0,
      knownValidAnswers: ['make', 'reach'],
    });
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('ambiguous_distractor');
  });
});
