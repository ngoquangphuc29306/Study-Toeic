import { describe, expect, it } from 'vitest';
import {
  MAX_STREAK_FREEZES,
  getConsecutiveLocalStreakWithFreeze,
  resolveStreakWithFreeze,
} from './streakFreeze';

describe('streakFreeze', () => {
  const refDate = new Date(2026, 11, 10, 14, 0, 0); // 2026-12-10

  it('auto-consumes 1 freeze when yesterday was missed and day before yesterday was studied', () => {
    const studied = new Set(['2026-12-07', '2026-12-08']); // missed 2026-12-09 (yesterday)
    const result = resolveStreakWithFreeze({
      studiedDates: studied,
      freezeCount: 1,
      frozenDates: [],
      lastMilestoneAwarded: 0,
      referenceDate: refDate,
    });

    expect(result.freezeUsedForDate).toBe('2026-12-09');
    expect(result.freezeCount).toBe(0);
    expect(result.frozenDates).toEqual(['2026-12-09']);
    expect(result.streak).toBe(2); // preserved at 2 without inflating
    expect(result.changed).toBe(true);
  });

  it('continues streak to 3 when user studies today after yesterday was frozen', () => {
    const studied = new Set(['2026-12-07', '2026-12-08', '2026-12-10']);
    const result = resolveStreakWithFreeze({
      studiedDates: studied,
      freezeCount: 0,
      frozenDates: ['2026-12-09'],
      lastMilestoneAwarded: 0,
      referenceDate: refDate,
    });

    expect(result.freezeUsedForDate).toBeNull();
    expect(result.streak).toBe(3);
    expect(result.changed).toBe(false);
  });

  it('does NOT consume freeze when user has no freeze left and resets streak to 0', () => {
    const studied = new Set(['2026-12-07', '2026-12-08']); // missed 2026-12-09
    const result = resolveStreakWithFreeze({
      studiedDates: studied,
      freezeCount: 0,
      frozenDates: [],
      lastMilestoneAwarded: 0,
      referenceDate: refDate,
    });

    expect(result.freezeUsedForDate).toBeNull();
    expect(result.streak).toBe(0);
    expect(result.frozenDates).toEqual([]);
  });

  it('does NOT consume freeze if user missed 2+ days ago (no active chain on dayBeforeYesterday)', () => {
    const studied = new Set(['2026-12-06', '2026-12-07']); // missed 08 and 09
    const result = resolveStreakWithFreeze({
      studiedDates: studied,
      freezeCount: 2,
      frozenDates: [],
      lastMilestoneAwarded: 0,
      referenceDate: refDate,
    });

    expect(result.freezeUsedForDate).toBeNull();
    expect(result.freezeCount).toBe(2);
    expect(result.streak).toBe(0);
  });

  it('awards +1 freeze when reaching a 7-day streak milestone (capped at MAX_STREAK_FREEZES)', () => {
    const studied = new Set([
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
    ]);
    const result = resolveStreakWithFreeze({
      studiedDates: studied,
      freezeCount: 1,
      frozenDates: [],
      lastMilestoneAwarded: 0,
      referenceDate: refDate,
    });

    expect(result.streak).toBe(7);
    expect(result.freezeCount).toBe(2);
    expect(result.earnedFreeze).toBe(true);
    expect(result.lastMilestoneAwarded).toBe(7);
    expect(result.changed).toBe(true);

    // Reaching cap does not exceed MAX_STREAK_FREEZES
    const capped = resolveStreakWithFreeze({
      studiedDates: studied,
      freezeCount: MAX_STREAK_FREEZES,
      frozenDates: [],
      lastMilestoneAwarded: 0,
      referenceDate: refDate,
    });
    expect(capped.freezeCount).toBe(MAX_STREAK_FREEZES);
    expect(capped.earnedFreeze).toBe(false);
  });

  it('bridges frozen days cleanly in getConsecutiveLocalStreakWithFreeze', () => {
    const studied = new Set(['2026-12-08', '2026-12-10']);
    const frozen = new Set(['2026-12-09']);
    expect(getConsecutiveLocalStreakWithFreeze(studied, frozen, refDate)).toBe(2);
  });
});
