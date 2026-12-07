import { describe, expect, it } from 'vitest';
import { computeWordEditDistance, evaluateGameDictation } from './wordAccuracy';

describe('dictation wordAccuracy (Phase 12.1 / 12.4)', () => {
  it('penalizes swapping subject and object (Plan 12.4)', () => {
    const res = evaluateGameDictation(
      ['The manager called the client.'],
      'the client called the manager',
    );
    expect(res.accuracy).toBeLessThan(1);
    expect(res.edits).toBe(2);
    expect(res.accuracy).toBeCloseTo(0.6, 5);
    expect(res.qualifiesForSpeedBonus).toBe(false);
  });

  it('grants 80% speed-bonus eligibility when 4 of 5 words match accurately (Plan 12.4)', () => {
    const res = evaluateGameDictation(
      ['Please submit the final report.'],
      'please submit the final',
    );
    expect(res.expectedCount).toBe(5);
    expect(res.edits).toBe(1);
    expect(res.accuracy).toBeCloseTo(0.8, 5);
    expect(res.qualifiesForSpeedBonus).toBe(true);
    expect(res.tokens.filter((t) => t.status === 'matched')).toHaveLength(4);
    expect(res.tokens.filter((t) => t.status === 'missing')).toHaveLength(1);
  });

  it('computes exact Levenshtein distance on word arrays and picks best variant', () => {
    expect(computeWordEditDistance(['a', 'b', 'c'], ['a', 'b', 'c'])).toBe(0);
    const res = evaluateGameDictation(
      ['Well, most buyers seem happy with it.', 'Well most buyers seem pleased with it.'],
      'well most buyers seem pleased with it',
    );
    expect(res.accuracy).toBe(1);
    expect(res.qualifiesForSpeedBonus).toBe(true);
  });
});
