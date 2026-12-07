import { getLocalDateKey } from '@/lib/date/localDate';

export const DEFAULT_STARTING_FREEZES = 1;
export const MAX_STREAK_FREEZES = 3;
export const STREAK_FREEZE_MILESTONE_DAYS = 7;
const MAX_RETAINED_FROZEN_DAYS = 60;

export interface ResolveStreakWithFreezeInput {
  studiedDates: ReadonlySet<string>;
  freezeCount: number;
  frozenDates: ReadonlyArray<string>;
  lastMilestoneAwarded: number;
  referenceDate?: Date;
}

export interface ResolveStreakWithFreezeResult {
  streak: number;
  freezeCount: number;
  frozenDates: string[];
  lastMilestoneAwarded: number;
  freezeUsedForDate: string | null;
  earnedFreeze: boolean;
  changed: boolean;
}

/**
 * Count consecutive studied local days ending today or yesterday,
 * where frozen dates bridge missed days without inflating the streak count.
 */
export function getConsecutiveLocalStreakWithFreeze(
  studiedDates: ReadonlySet<string>,
  frozenDates: ReadonlySet<string>,
  referenceDate: Date = new Date()
): number {
  if (studiedDates.size === 0) return 0;

  const today = new Date(referenceDate);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const todayKey = getLocalDateKey(today);
  const yesterdayKey = getLocalDateKey(yesterday);

  let currentDate: Date;
  if (studiedDates.has(todayKey)) {
    currentDate = today;
  } else if (studiedDates.has(yesterdayKey) || frozenDates.has(yesterdayKey)) {
    currentDate = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  let guard = 0;
  while (guard < 400) {
    const key = getLocalDateKey(currentDate);
    if (studiedDates.has(key)) {
      streak++;
    } else if (!frozenDates.has(key)) {
      break;
    }
    currentDate.setDate(currentDate.getDate() - 1);
    guard++;
  }

  return streak;
}

/**
 * Resolve a user's study streak with automatic Streak Freeze protection
 * and 7-day milestone Freeze rewards.
 */
export function resolveStreakWithFreeze(
  input: ResolveStreakWithFreezeInput
): ResolveStreakWithFreezeResult {
  const referenceDate = input.referenceDate ? new Date(input.referenceDate) : new Date();
  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const dayBeforeYesterday = new Date(referenceDate);
  dayBeforeYesterday.setDate(dayBeforeYesterday.getDate() - 2);

  const yesterdayKey = getLocalDateKey(yesterday);
  const dayBeforeYesterdayKey = getLocalDateKey(dayBeforeYesterday);

  // Prune very old frozen dates (> 60 days ago) to keep the array compact
  const cutoffDate = new Date(referenceDate);
  cutoffDate.setDate(cutoffDate.getDate() - MAX_RETAINED_FROZEN_DAYS);
  const cutoffKey = getLocalDateKey(cutoffDate);

  const effectiveFrozen = new Set<string>();
  for (const d of input.frozenDates) {
    if (d >= cutoffKey) {
      effectiveFrozen.add(d);
    }
  }

  let nextFreezeCount = Math.max(0, Math.min(MAX_STREAK_FREEZES, input.freezeCount));
  let freezeUsedForDate: string | null = null;
  let changed = effectiveFrozen.size !== input.frozenDates.length;

  // Auto-consume 1 Freeze if yesterday was missed, user had an active chain on dayBeforeYesterday, and has >= 1 Freeze
  const missedYesterday =
    !input.studiedDates.has(yesterdayKey) && !effectiveFrozen.has(yesterdayKey);
  const hadActiveChainBeforeYesterday =
    input.studiedDates.has(dayBeforeYesterdayKey) || effectiveFrozen.has(dayBeforeYesterdayKey);

  if (missedYesterday && hadActiveChainBeforeYesterday && nextFreezeCount > 0) {
    effectiveFrozen.add(yesterdayKey);
    nextFreezeCount -= 1;
    freezeUsedForDate = yesterdayKey;
    changed = true;
  }

  const streak = getConsecutiveLocalStreakWithFreeze(
    input.studiedDates,
    effectiveFrozen,
    referenceDate
  );

  // Award +1 Freeze at every 7-day streak milestone (7, 14, 21...), capped at MAX_STREAK_FREEZES
  const currentMilestone =
    Math.floor(streak / STREAK_FREEZE_MILESTONE_DAYS) * STREAK_FREEZE_MILESTONE_DAYS;
  let nextLastMilestone = Math.max(0, input.lastMilestoneAwarded);
  let earnedFreeze = false;

  if (currentMilestone >= STREAK_FREEZE_MILESTONE_DAYS && currentMilestone > nextLastMilestone) {
    if (nextFreezeCount < MAX_STREAK_FREEZES) {
      nextFreezeCount = Math.min(MAX_STREAK_FREEZES, nextFreezeCount + 1);
      earnedFreeze = true;
    }
    nextLastMilestone = currentMilestone;
    changed = true;
  } else if (streak < nextLastMilestone) {
    // Streak broke and restarted below previous milestone; allow earning again on rebuild
    nextLastMilestone = currentMilestone;
    changed = true;
  }

  const sortedFrozenDates = Array.from(effectiveFrozen).sort();

  return {
    streak,
    freezeCount: nextFreezeCount,
    frozenDates: sortedFrozenDates,
    lastMilestoneAwarded: nextLastMilestone,
    freezeUsedForDate,
    earnedFreeze,
    changed,
  };
}
