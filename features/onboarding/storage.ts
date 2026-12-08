const TOUR_DONE_PREFIX = 'easytoeic:onboarding:tour-done:';
const CHECKLIST_DISMISSED_PREFIX = 'easytoeic:onboarding:checklist-dismissed:';
const GAME_PLAYED_PREFIX = 'easytoeic:onboarding:game-played:';

function safeGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore private-mode or quota errors
  }
}

export function hasCompletedOnboardingTour(userId: string | null): boolean {
  if (!userId) return true;
  return safeGet(`${TOUR_DONE_PREFIX}${userId}`) === '1';
}

export function markOnboardingTourCompleted(userId: string | null): void {
  if (!userId) return;
  safeSet(`${TOUR_DONE_PREFIX}${userId}`, '1');
}

export function isOnboardingChecklistDismissed(userId: string | null): boolean {
  if (!userId) return true;
  return safeGet(`${CHECKLIST_DISMISSED_PREFIX}${userId}`) === '1';
}

export function dismissOnboardingChecklist(userId: string | null): void {
  if (!userId) return;
  safeSet(`${CHECKLIST_DISMISSED_PREFIX}${userId}`, '1');
}

export function hasPlayedOnboardingGame(userId: string | null): boolean {
  if (!userId) return false;
  return safeGet(`${GAME_PLAYED_PREFIX}${userId}`) === '1';
}

export function markOnboardingGamePlayed(userId: string | null): void {
  if (!userId) return;
  safeSet(`${GAME_PLAYED_PREFIX}${userId}`, '1');
}

export interface AutoTourEligibility {
  userId: string | null;
  totalVocabularies: number;
  studiedToday: boolean;
  studyStreak: number;
}

/**
 * Only auto-launch the 4-step tour for brand-new accounts that have not yet
 * added vocabulary or built a study history, and have not already seen it.
 */
export function shouldAutoStartOnboardingTour(input: AutoTourEligibility): boolean {
  if (!input.userId) return false;
  if (hasCompletedOnboardingTour(input.userId)) return false;
  return input.totalVocabularies === 0 && !input.studiedToday && input.studyStreak === 0;
}
