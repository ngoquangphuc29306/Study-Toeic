/**
 * Session-result fixtures for the session summary UI.
 *
 * Framework-agnostic plain objects shaped exactly like `../types`, so a
 * component can be built and tested against them before any Gamification RPC
 * exists. Numbers follow the TRIAL cost curve `min(60 + 20×(L−1), 300)` and the
 * worked example in TECHNICAL_SPECIFICATION §3.1: "Khi chỉ có 59 XP, còn thiếu
 * 1; tại 60 XP là Lv.2 và tiến độ 0/80".
 *
 * Do not import React or any runtime dependency here.
 */

import type {
  SessionResult,
  SessionResultConfirmed,
  SessionResultError,
  SessionResultPending,
} from '../types';

/** Level 1 costs 60 XP, so 59 XP is Level 1 with exactly one XP missing. */
export const preLevelUpSessionResult: SessionResultConfirmed = {
  status: 'confirmed',
  reference: 'b1000000-0000-4000-8000-000000000001',
  asOf: '2026-12-09T20:41:00+07:00',
  lessonSaved: true,
  xp: {
    xpDelta: 2,
    totalXp: 59,
    leveledUp: false,
    levelProgress: {
      level: 1,
      xpIntoLevel: 59,
      xpToNextLevel: 1,
      totalXp: 59,
    },
  },
};

/** The 59 → 60 crossing: Level 2 begins, and Level 2 costs 80 XP. */
export const levelUpSessionResult: SessionResultConfirmed = {
  status: 'confirmed',
  reference: 'b1000000-0000-4000-8000-000000000002',
  asOf: '2026-12-09T20:47:00+07:00',
  lessonSaved: true,
  xp: {
    xpDelta: 1,
    totalXp: 60,
    leveledUp: true,
    levelProgress: {
      level: 2,
      xpIntoLevel: 0,
      xpToNextLevel: 80,
      totalXp: 60,
    },
  },
};

/** Lesson committed, allocation still running: show progress, never zeros. */
export const pendingSessionResult: SessionResultPending = {
  status: 'pending',
  reference: 'b1000000-0000-4000-8000-000000000003',
  asOf: '2026-12-09T20:48:00+07:00',
  lessonSaved: true,
  xp: null,
};

/** The source mutation never committed: no reference, retrying is correct. */
export const saveFailedSessionResult: SessionResultError = {
  status: 'error',
  reference: null,
  asOf: '2026-12-09T20:49:00+07:00',
  lessonSaved: false,
  errorCode: 'RETRYABLE_BUSY',
  retryable: true,
  xp: null,
};

/**
 * The lesson committed and the post-commit allocation errored. The learner keeps
 * the lesson and must not be asked to redo it; the job retries server-side, so
 * the client has nothing to retry.
 */
export const processingErrorSessionResult: SessionResultError = {
  status: 'error',
  reference: 'b1000000-0000-4000-8000-000000000004',
  asOf: '2026-12-09T20:50:00+07:00',
  lessonSaved: true,
  errorCode: 'PENDING',
  retryable: false,
  xp: null,
};

/** Every fixture in render order, for table-driven component tests. */
export const sessionResultFixtures: readonly SessionResult[] = [
  preLevelUpSessionResult,
  levelUpSessionResult,
  pendingSessionResult,
  saveFailedSessionResult,
  processingErrorSessionResult,
];
