/**
 * Personal progress, goals, badges, and profile appearance fixtures for U02 & U03.
 *
 * Framework-agnostic plain objects shaped exactly like `../types`, so
 * presentation components and tests exercise every confirmed, pending,
 * unknown-baseline, orientation, and unsupported-evidence state without
 * depending on RPCs or real user data.
 */

import type {
  BadgeGroupView,
  LearningGoal,
  LearningReminder,
  PersonalProgressData,
  ProfileAppearanceData,
} from '../types';

export const activeDayGoalFixture: LearningGoal = {
  id: 'goal-day-active-1',
  periodKind: 'day',
  startsOn: '2026-12-09',
  metric: 'active_minutes',
  target: 10,
  focus: null,
  repeatWeekly: false,
  status: 'active',
  revision: 2,
  progress: 7,
  pending: false,
  completed: false,
};

export const activeWeekGoalFixture: LearningGoal = {
  id: 'goal-week-active-1',
  periodKind: 'week',
  startsOn: '2026-12-07',
  metric: 'learning_days',
  target: 3,
  focus: 'Từ vựng TOEIC',
  repeatWeekly: true,
  status: 'active',
  revision: 3,
  progress: 2,
  pending: false,
  completed: false,
};

export const scheduledNextWeekGoalFixture: LearningGoal = {
  id: 'goal-week-next-1',
  periodKind: 'week',
  startsOn: '2026-12-14',
  metric: 'learning_days',
  target: 4,
  focus: 'Luyện đề Part 5–7',
  repeatWeekly: true,
  status: 'active',
  revision: 5,
  progress: null,
  pending: false,
  completed: null,
};

export const orientationWeekGoalFixture: LearningGoal = {
  id: 'goal-week-orientation-1',
  periodKind: 'week',
  startsOn: '2026-12-07',
  metric: 'learning_days',
  target: 3,
  focus: null,
  repeatWeekly: false,
  status: 'orientation',
  revision: 1,
  progress: 1,
  pending: true,
  completed: null,
};

export const defaultOffReminderFixture: LearningReminder = {
  enabled: false,
  days: [],
  time: null,
  paused: false,
};

export const enabledReminderFixture: LearningReminder = {
  enabled: true,
  days: [1, 3, 5],
  time: '20:30',
  paused: false,
};

/** Full loaded weekly personal progress with confirmed baseline, heatmap states, and goals. */
export const loadedPersonalProgressFixture: PersonalProgressData = {
  asOf: '2026-12-09T20:45:00+07:00',
  period: 'week',
  startsOn: '2026-12-07',
  endsOn: '2026-12-13',
  xp: 185,
  activeMs: 5_400_000, // 90 minutes
  learningDays: 4,
  totalLearningDays: 28,
  levelProgress: {
    level: 6,
    xpIntoLevel: 90,
    xpToNextLevel: 70,
    totalXp: 610,
  },
  comparison: {
    xp: 35,
    activeMs: 900_000, // +15 minutes vs same elapsed period
    learningDays: 1,
  },
  currentStreak: 6,
  longestStreak: 14,
  freezeCount: 2,
  freezeProgress: 5,
  todayActiveMs: 420_000, // 7 minutes
  todayQualified: true,
  baselineReady: true,
  timePaused: false,
  timeControlVersion: 4,
  heatmap: [
    { day: '2026-12-03', activeMs: 600_000, state: 'learned' },
    { day: '2026-12-04', activeMs: 0, state: 'protected' },
    { day: '2026-12-05', activeMs: 0, state: 'protected_incident' },
    { day: '2026-12-06', activeMs: 120_000, state: 'missed' },
    { day: '2026-12-07', activeMs: 1_500_000, state: 'learned' },
    { day: '2026-12-08', activeMs: 1_800_000, state: 'pending' },
    { day: '2026-12-09', activeMs: 420_000, state: 'qualified' },
  ],
  featureTotals: [
    { key: 'flashcards', activeMs: 2_400_000 },
    { key: 'toeic_practice', activeMs: 1_800_000 },
    { key: 'synonyms', activeMs: 720_000 },
    { key: 'games', activeMs: 480_000 },
  ],
  focusTotals: [
    { key: 'vocabulary', activeMs: 3_120_000 },
    { key: 'reading', activeMs: 1_380_000 },
    { key: 'listening', activeMs: 900_000 },
  ],
  dayGoal: activeDayGoalFixture,
  weekGoal: activeWeekGoalFixture,
  nextWeekGoal: scheduledNextWeekGoalFixture,
  newWordsSupported: true,
  pending: false,
  reminder: defaultOffReminderFixture,
};

/**
 * Unknown baseline fixture (`baselineReady: false`): streak and comparison
 * values are null and must NEVER be displayed as fabricated zeros.
 */
export const unknownBaselinePersonalProgressFixture: PersonalProgressData = {
  asOf: '2026-12-09T10:15:00+07:00',
  period: 'day',
  startsOn: '2026-12-09',
  endsOn: '2026-12-09',
  xp: 12,
  activeMs: 180_000, // 3 minutes (below 5-min habit)
  learningDays: 0,
  totalLearningDays: 0,
  levelProgress: {
    level: 1,
    xpIntoLevel: 12,
    xpToNextLevel: 48,
    totalXp: 12,
  },
  comparison: {
    xp: null,
    activeMs: null,
    learningDays: null,
  },
  currentStreak: null,
  longestStreak: null,
  freezeCount: 1,
  freezeProgress: null,
  todayActiveMs: 180_000,
  todayQualified: false,
  baselineReady: false,
  timePaused: false,
  timeControlVersion: 1,
  heatmap: [
    { day: '2026-12-07', activeMs: 0, state: 'unknown' },
    { day: '2026-12-08', activeMs: 0, state: 'unknown' },
    { day: '2026-12-09', activeMs: 180_000, state: 'open' },
  ],
  featureTotals: [{ key: 'flashcards', activeMs: 180_000 }],
  focusTotals: [{ key: 'unknown', activeMs: 180_000 }],
  dayGoal: null,
  weekGoal: null,
  nextWeekGoal: null,
  newWordsSupported: false,
  pending: false,
  reminder: defaultOffReminderFixture,
};

/** Pending reconciliation + paused study time + orientation week fixture. */
export const pendingPersonalProgressFixture: PersonalProgressData = {
  ...loadedPersonalProgressFixture,
  asOf: '2026-12-09T21:10:00+07:00',
  timePaused: true,
  timeControlVersion: 7,
  pending: true,
  dayGoal: {
    ...activeDayGoalFixture,
    pending: true,
    completed: null,
  },
  weekGoal: orientationWeekGoalFixture,
  nextWeekGoal: null,
  heatmap: [
    { day: '2026-12-07', activeMs: 900_000, state: 'learned' },
    { day: '2026-12-08', activeMs: 600_000, state: 'pending' },
    { day: '2026-12-09', activeMs: 360_000, state: 'pending' },
  ],
};

/**
 * Complete 10 learning groups + 1 founder group matching GAMIFICATION_BUSINESS_RULES.md.
 * Includes achieved Tier I/II/III, Level 100 variant, pending, not-achieved,
 * and unsupported recall/repair states.
 */
export const badgeGroupFixtures: BadgeGroupView[] = [
  {
    code: 'level_journey',
    progress: 100,
    supported: true,
    pending: false,
    milestones: [
      { value: 5, achievementId: 'ach-level-5', achievedAt: '2026-10-01T10:00:00+07:00' },
      { value: 20, achievementId: 'ach-level-20', achievedAt: '2026-10-20T10:00:00+07:00' },
      { value: 50, achievementId: 'ach-level-50', achievedAt: '2026-11-15T10:00:00+07:00' },
      { value: 100, achievementId: 'ach-level-100', achievedAt: '2026-12-08T10:00:00+07:00' },
    ],
  },
  {
    code: 'streak_rhythm',
    progress: 34,
    supported: true,
    pending: false,
    milestones: [
      { value: 7, achievementId: 'ach-streak-7', achievedAt: '2026-10-10T10:00:00+07:00' },
      { value: 30, achievementId: 'ach-streak-30', achievedAt: '2026-11-12T10:00:00+07:00' },
      { value: 100, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'active_time',
    progress: 4,
    supported: true,
    pending: false,
    milestones: [
      { value: 1, achievementId: 'ach-time-1', achievedAt: '2026-10-02T10:00:00+07:00' },
      { value: 10, achievementId: null, achievedAt: null },
      { value: 50, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'recall',
    progress: null,
    supported: false,
    pending: false,
    milestones: [
      { value: 10, achievementId: null, achievedAt: null },
      { value: 30, achievementId: null, achievedAt: null },
      { value: 100, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'repair',
    progress: null,
    supported: false,
    pending: false,
    milestones: [
      { value: 10, achievementId: null, achievedAt: null },
      { value: 30, achievementId: null, achievedAt: null },
      { value: 100, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'words',
    progress: 145,
    supported: true,
    pending: true,
    milestones: [
      { value: 50, achievementId: 'ach-words-50', achievedAt: '2026-10-18T10:00:00+07:00' },
      { value: 200, achievementId: null, achievedAt: null },
      { value: 500, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'synonyms',
    progress: 12,
    supported: true,
    pending: false,
    milestones: [
      { value: 20, achievementId: null, achievedAt: null },
      { value: 100, achievementId: null, achievedAt: null },
      { value: 300, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'games',
    progress: 68,
    supported: true,
    pending: false,
    milestones: [
      { value: 50, achievementId: 'ach-games-50', achievedAt: '2026-11-01T10:00:00+07:00' },
      { value: 200, achievementId: null, achievedAt: null },
      { value: 500, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'toeic',
    progress: 24,
    supported: true,
    pending: false,
    milestones: [
      { value: 50, achievementId: null, achievedAt: null },
      { value: 200, achievementId: null, achievedAt: null },
      { value: 500, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'weekly_goals',
    progress: 5,
    supported: true,
    pending: false,
    milestones: [
      { value: 1, achievementId: 'ach-weekly-1', achievedAt: '2026-10-14T10:00:00+07:00' },
      { value: 4, achievementId: 'ach-weekly-4', achievedAt: '2026-11-18T10:00:00+07:00' },
      { value: 12, achievementId: null, achievedAt: null },
    ],
  },
  {
    code: 'founder',
    progress: 1,
    supported: true,
    pending: false,
    milestones: [
      { value: 1, achievementId: 'ach-founder-1', achievedAt: '2026-09-01T00:00:00+07:00' },
    ],
  },
];

/** Variant where level_journey is at Level 50 (Tier III without 100 seal) for side-by-side testing. */
export const level50BadgeGroupFixture: BadgeGroupView = {
  code: 'level_journey',
  progress: 54,
  supported: true,
  pending: false,
  milestones: [
    { value: 5, achievementId: 'ach-level-5', achievedAt: '2026-10-01T10:00:00+07:00' },
    { value: 20, achievementId: 'ach-level-20', achievedAt: '2026-10-20T10:00:00+07:00' },
    { value: 50, achievementId: 'ach-level-50', achievedAt: '2026-11-15T10:00:00+07:00' },
    { value: 100, achievementId: null, achievedAt: null },
  ],
};

/** Profile appearance fixture where Level 20 is unlocked, yet learner intentionally keeps Level 5 frame. */
export const profileAppearanceFixture: ProfileAppearanceData = {
  selectedBadges: ['ach-level-100', 'ach-streak-30'],
  avatarFrame: 5,
  titleLevel: 5,
  availableFrames: [5, 20],
  celebrationEnabled: true,
};

/** Profile appearance fixture with all 4 milestone frames/titles unlocked and celebration disabled. */
export const profileAppearanceAllUnlockedFixture: ProfileAppearanceData = {
  selectedBadges: ['ach-level-100', 'ach-streak-30', 'ach-founder-1'],
  avatarFrame: 50,
  titleLevel: 100,
  availableFrames: [5, 20, 50, 100],
  celebrationEnabled: false,
};
