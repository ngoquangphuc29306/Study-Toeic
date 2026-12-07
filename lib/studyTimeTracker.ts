import { getLocalDateKey } from '@/lib/date/localDate';

const STUDY_SECONDS_STORAGE_PREFIX = 'easytoeic:study-seconds:';
const STREAK_FREEZE_STORAGE_KEY = 'easytoeic:streak-freeze-count';

function getTodayStorageKey(now: Date = new Date()): string {
  return `${STUDY_SECONDS_STORAGE_PREFIX}${getLocalDateKey(now)}`;
}

/**
 * Read accumulated active foreground seconds in the app for today.
 */
export function getTodayStudySeconds(now: Date = new Date()): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(getTodayStorageKey(now));
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

/**
 * Add active foreground seconds to today's counter and return the updated total.
 */
export function addTodayStudySeconds(deltaSeconds: number, now: Date = new Date()): number {
  if (typeof window === 'undefined' || deltaSeconds <= 0) return 0;
  const next = getTodayStudySeconds(now) + Math.round(deltaSeconds);
  try {
    window.localStorage.setItem(getTodayStorageKey(now), String(next));
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return next;
}

/**
 * Convert seconds to rounded-down whole minutes for compact display (e.g. "7m").
 */
export function getTodayStudyMinutes(now: Date = new Date()): number {
  return Math.floor(getTodayStudySeconds(now) / 60);
}

/**
 * Read cached Streak Freeze count (defaults to 0 when unset).
 */
export function getStreakFreezeCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(STREAK_FREEZE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

/**
 * Sync the authoritative Streak Freeze count from Supabase into local cache.
 */
export function setCachedStreakFreezeCount(count: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Math.max(0, Math.floor(count));
    window.localStorage.setItem(STREAK_FREEZE_STORAGE_KEY, String(safe));
  } catch {
    // Ignore storage errors
  }
}
