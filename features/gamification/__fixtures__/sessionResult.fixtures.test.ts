import { describe, expect, it } from 'vitest';

import type { SessionResult } from '../types';
import {
  levelUpSessionResult,
  preLevelUpSessionResult,
  pendingSessionResult,
  saveFailedSessionResult,
  processingErrorSessionResult,
  sessionResultFixtures,
} from './sessionResult.fixtures';

/**
 * The TRIAL level cost from TECHNICAL_SPECIFICATION §3.1: min(60 + 20×(L−1), 300).
 * Re-implemented here from the specification so the fixtures are checked against
 * the spec rather than against an implementation that could drift with them.
 */
function trialLevelCost(level: number): number {
  return Math.min(60 + 20 * (level - 1), 300);
}

/** The authoritative level() algorithm from TECHNICAL_SPECIFICATION §3.1. */
function trialLevel(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
  totalXp: number;
} {
  let remaining = totalXp;
  let level = 1;
  while (trialLevelCost(level) < 300 && remaining >= trialLevelCost(level)) {
    remaining -= trialLevelCost(level);
    level += 1;
  }
  if (trialLevelCost(level) === 300) {
    level += Math.floor(remaining / 300);
    remaining = remaining % 300;
  }
  return {
    level,
    xpIntoLevel: remaining,
    xpToNextLevel: trialLevelCost(level) - remaining,
    totalXp,
  };
}

describe('session result fixtures', () => {
  it('exposes exactly the four states U01 renders, plus the pre-level-up baseline', () => {
    expect(sessionResultFixtures.map((fixture: SessionResult) => fixture.status)).toEqual([
      'confirmed',
      'confirmed',
      'pending',
      'error',
      'error',
    ]);
  });

  it('models 59 XP as Level 1 still one XP short of Level 2', () => {
    expect(preLevelUpSessionResult.xp.totalXp).toBe(59);
    expect(preLevelUpSessionResult.xp.leveledUp).toBe(false);
    expect(preLevelUpSessionResult.xp.levelProgress).toEqual(trialLevel(59));
    expect(preLevelUpSessionResult.xp.levelProgress.xpToNextLevel).toBe(1);
  });

  it('models the 59 → 60 crossing as Level 2 with 0/80 progress', () => {
    expect(levelUpSessionResult.xp.xpDelta).toBe(1);
    expect(levelUpSessionResult.xp.totalXp).toBe(60);
    expect(levelUpSessionResult.xp.leveledUp).toBe(true);
    expect(levelUpSessionResult.xp.levelProgress).toEqual(trialLevel(60));
    expect(levelUpSessionResult.xp.levelProgress.level).toBe(2);
    expect(levelUpSessionResult.xp.levelProgress.xpIntoLevel).toBe(0);
    expect(levelUpSessionResult.xp.levelProgress.xpToNextLevel).toBe(80);
  });

  it('keeps every confirmed fixture consistent with its own total', () => {
    for (const fixture of sessionResultFixtures) {
      if (fixture.status !== 'confirmed') continue;
      expect(fixture.xp.levelProgress).toEqual(trialLevel(fixture.xp.totalXp));
      expect(fixture.xp.levelProgress.totalXp).toBe(fixture.xp.totalXp);
    }
  });

  it('carries no XP numbers at all while the result is pending', () => {
    expect(pendingSessionResult.xp).toBeNull();
    expect(pendingSessionResult.lessonSaved).toBe(true);
    expect(pendingSessionResult.reference).toBeTruthy();
  });

  it('separates a failed save from a post-commit processing error', () => {
    expect(saveFailedSessionResult.lessonSaved).toBe(false);
    expect(saveFailedSessionResult.reference).toBeNull();
    expect(saveFailedSessionResult.retryable).toBe(true);

    expect(processingErrorSessionResult.lessonSaved).toBe(true);
    expect(processingErrorSessionResult.reference).toBeTruthy();
    expect(processingErrorSessionResult.retryable).toBe(false);
  });

  it('timestamps every fixture with an Asia/Ho_Chi_Minh as_of the UI can display', () => {
    for (const fixture of sessionResultFixtures) {
      expect(fixture.asOf).toMatch(/\+07:00$/);
      expect(Number.isNaN(Date.parse(fixture.asOf))).toBe(false);
    }
  });
});
