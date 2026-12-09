/**
 * Gamification DTO contract.
 *
 * This file is the slice contract between the PostgreSQL projection RPCs
 * (`gamification` schema, see `supabase/migrations/20261209000000_gamification_foundation.sql`)
 * and every UI surface. It describes shapes and states only — no logic, no
 * React, no Supabase client types — so that UI work can be built and tested
 * against it before the RPCs exist.
 *
 * Scope of this first version is deliberately the session-result / XP-level
 * slice that `get_learning_progress(view='session')` returns plus the few
 * shared primitives the session and day surfaces already need. Later tasks add
 * the target, time, goal, badge and rank slices to this file.
 *
 * Specification references: TECHNICAL_SPECIFICATION §2.1 (error codes and the
 * commit/pending contract), §2.3 (`get_learning_progress`), §3.1 (`level()`
 * and the TRIAL cost curve `min(60 + 20×(L−1), 300)`).
 */

/** Views accepted by `get_learning_progress` (TECHNICAL_SPECIFICATION §2.3). */
export type LearningProgressView = 'overview' | 'progress' | 'session' | 'badges' | 'history';

/** `gamification.learning_days.state` — the lifecycle of one Asia/Ho_Chi_Minh day. */
export type LearningDayState =
  | 'open'
  | 'qualified'
  | 'pending'
  | 'learned'
  | 'protected'
  | 'missed';

/**
 * Error codes carried by service/DTO results (TECHNICAL_SPECIFICATION §2.1).
 * They classify what the UI may do next; they are not raw PostgreSQL SQLSTATEs.
 */
export type GamificationErrorCode =
  | 'AUTH_REQUIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'SOURCE_CLOSED'
  | 'KEY_CONFLICT'
  | 'VERSION_CONFLICT'
  | 'RETRYABLE_BUSY'
  | 'NETWORK_UNKNOWN'
  | 'PENDING'
  | 'UNSUPPORTED_EVIDENCE';

/**
 * Output of the authoritative `level()` algorithm (TECHNICAL_SPECIFICATION §3.1),
 * returned verbatim by the server. The client formats it and never recomputes
 * the curve, because the cost curve belongs to the active config version.
 */
export type LevelProgress = {
  /** Current level, 1-based. */
  readonly level: number;
  /** XP already accumulated inside `level` ("còn trong level"). */
  readonly xpIntoLevel: number;
  /** XP still required to reach `level + 1` ("chi phí(L) − còn"). */
  readonly xpToNextLevel: number;
  /** Confirmed lifetime XP this progress was derived from. */
  readonly totalXp: number;
};

/** Confirmed XP outcome of one study session. */
export type SessionXpSummary = {
  /** Net confirmed XP attributable to this session. May be 0, never negative here. */
  readonly xpDelta: number;
  /** Confirmed lifetime XP after the session. Equals `levelProgress.totalXp`. */
  readonly totalXp: number;
  /** Level progress derived from `totalXp` by the server. */
  readonly levelProgress: LevelProgress;
  /** True when `level` increased as a result of this session. */
  readonly leveledUp: boolean;
};

/**
 * Everything Gamification confirmed for the session has been allocated and the
 * numbers are official.
 */
export type SessionResultConfirmed = {
  readonly status: 'confirmed';
  /** Server-issued reference for the activity, usable for replay and support. */
  readonly reference: string;
  /** Server `as_of` instant the values were read at, ISO 8601 with offset. */
  readonly asOf: string;
  /** The lesson itself was committed; only true for confirmed results. */
  readonly lessonSaved: true;
  readonly xp: SessionXpSummary;
};

/**
 * The lesson is committed but allocation has not finished. The UI shows
 * "Đã lưu bài học · Đang cập nhật thành tích" and must not substitute zeros
 * (TECHNICAL_SPECIFICATION §2.1, PENDING).
 */
export type SessionResultPending = {
  readonly status: 'pending';
  readonly reference: string;
  readonly asOf: string;
  readonly lessonSaved: true;
  /** No confirmed XP exists yet — explicitly null rather than a zeroed summary. */
  readonly xp: null;
};

/**
 * Either the lesson failed to save (`lessonSaved: false`, nothing committed,
 * the learner may retry the same request key) or the lesson committed and the
 * post-commit allocation errored (`lessonSaved: true`, the learner must not be
 * asked to redo the lesson).
 */
export type SessionResultError = {
  readonly status: 'error';
  /** Present only once the source mutation committed. */
  readonly reference: string | null;
  readonly asOf: string;
  readonly lessonSaved: boolean;
  readonly errorCode: GamificationErrorCode;
  /** True when retrying the same request key is the correct next action. */
  readonly retryable: boolean;
  /** No confirmed XP is ever reported alongside an error. */
  readonly xp: null;
};

/**
 * `get_learning_progress(view='session')` result, discriminated on `status`.
 * This is the contract the session-summary UI renders.
 */
export type SessionResult = SessionResultConfirmed | SessionResultPending | SessionResultError;
export type LearningSessionKind = 'game' | 'toeic' | 'synonym';
export type LearningSessionResult = SessionResult & { feedbackReference: string | null };

export type ProgressPeriod = 'day' | 'week' | 'month' | 'all';
export type GoalMetric = 'active_minutes' | 'new_words' | 'learning_days';
export type LearningGoal = {
  id: string; periodKind: 'day' | 'week'; startsOn: string; metric: GoalMetric;
  target: number; focus: string | null; repeatWeekly: boolean;
  status: 'active' | 'orientation' | 'cancelled'; revision: number;
  progress: number | null; pending: boolean; completed: boolean | null;
};
export type GoalChange = {
  periodKind: 'day' | 'week'; metric: GoalMetric; target: number;
  focus: string | null; repeatWeekly: boolean; action: 'set' | 'cancel' | 'stop_repeat';
  expectedRevision: number;
};
export type LearningReminder = { enabled: boolean; days: number[]; time: string | null; paused: boolean };
export type PersonalProgressData = {
  asOf: string; period: ProgressPeriod; startsOn: string; endsOn: string;
  xp: number; activeMs: number; learningDays: number; totalLearningDays: number;
  levelProgress: LevelProgress;
  comparison: { xp: number | null; activeMs: number | null; learningDays: number | null };
  currentStreak: number | null; longestStreak: number | null; freezeCount: number;
  freezeProgress: number | null; todayActiveMs: number; todayQualified: boolean;
  baselineReady: boolean; timePaused: boolean; timeControlVersion: number;
  heatmap: { day: string; activeMs: number; state: LearningDayState | 'protected_incident' | 'unknown' }[];
  featureTotals: { key: string; activeMs: number }[];
  focusTotals: { key: string; activeMs: number }[];
  dayGoal: LearningGoal | null; weekGoal: LearningGoal | null; nextWeekGoal: LearningGoal | null;
  newWordsSupported: boolean; pending: boolean; reminder: LearningReminder;
};
export type BadgeGroupCode = 'level_journey' | 'streak_rhythm' | 'active_time' | 'recall' | 'repair'
  | 'words' | 'synonyms' | 'games' | 'toeic' | 'weekly_goals' | 'founder';
export type BadgeGroupView = {
  code: BadgeGroupCode; progress: number | null; supported: boolean; pending: boolean;
  milestones: { value: number; achievementId: string | null; achievedAt: string | null }[];
};
export type ProfileAppearanceData = {
  selectedBadges: string[]; avatarFrame: number | null; titleLevel: number | null;
  availableFrames: number[]; celebrationEnabled: boolean;
};
export type BadgeCollectionData = { asOf: string; groups: BadgeGroupView[]; appearance: ProfileAppearanceData };
export type LearningPreferencesPatch = Partial<{
  selectedBadges: string[]; avatarFrame: number | null; titleLevel: number | null; celebrationEnabled: boolean;
  reminderEnabled: boolean; reminderDays: number[]; reminderTime: string | null; reminderPaused: boolean;
}>;
export type LearningFeedback = {
  levels: number[]; badges: { group: BadgeGroupCode; milestone: number }[];
  goals: LearningGoal[]; reminder: boolean; statusChanged: boolean;
};
export type ProgressSection = 'overview' | 'goals' | 'badges' | 'history' | 'activity';
export type LearningHistoryPage = {
  items: { id: string; kind: 'level' | 'badge'; groupCode: string; milestone: number;
    achievedAt: string; validity: 'valid' | 'excluded' }[];
  nextCursor: string | null;
};
export type PreviewLessonData = { vocabularies: import('@/lib/types').Vocabulary[]; topics: import('@/lib/types').Topic[] };
export type LearningPrivacy = {
  version: number; leaderboard: boolean; hall: boolean; activity: boolean; profile: boolean; autoShareTypes: string[];
};
export type LearningPrivacyPatch = Partial<Omit<LearningPrivacy, 'version'>>;
export type LearningAdjustment = {
  id: string; objectKind: string; objectId: string; createdAt: string; reason: string;
  before: Record<string, unknown>; after: Record<string, unknown>;
};
export type LearningAdjustmentChange = {
  subjectId: string; objectKind: 'receipt' | 'time'; objectId: string; action: 'exclude' | 'restore' | 'add'; reason: string;
};
export type LearningAdjustmentPreview = LearningAdjustmentChange & {
  expectedVersion: number; expectedFingerprint: string; before: Record<string, unknown>; after: Record<string, unknown>;
};
export type LearningAdminInspection = {
  subjectId: string; summary: { sourceVersion: number; totalXp: number; activeMs: number; level: number;
    learningDays: number; freezeCount: number | null } | null;
  receipts: Record<string, unknown>[]; time: Record<string, unknown>[]; ledger: Record<string, unknown>[];
  adjustments: Record<string, unknown>[];
};
