import { afterEach, expect, it, vi } from 'vitest';
import type { ToeicAttemptSession } from '../attemptContracts';
import { createAttemptResources, handOffAttempt, takeAttemptLaunch } from './toeicAttemptLaunch';

const session: ToeicAttemptSession = {
  attemptId: 'attempt', testId: 'test', mode: 'exam', status: 'in_progress', selectedParts: [1],
  startedAt: '2026-01-01T00:00:00Z', deadlineAt: '2026-01-01T02:00:00Z',
  totalQuestions: 0, questions: [], answers: [], serverNow: '2026-01-01T00:00:00Z', remainingSeconds: 7200,
};

afterEach(() => { vi.useRealTimers(); });

it('hands the start response to one matching navigation and counts travel time against the deadline', () => {
  vi.useFakeTimers();
  const resources = createAttemptResources();
  handOffAttempt(session, resources);
  vi.advanceTimersByTime(2500);
  const launch = takeAttemptLaunch('attempt');
  expect(launch?.resources).toBe(resources);
  expect(launch?.session.remainingSeconds).toBe(7198);
  expect(launch?.session.serverNow).toBe('2026-01-01T00:00:02.500Z');
  expect(takeAttemptLaunch('attempt')).toBeUndefined();
});

it('uses the authoritative session read for another attempt or a late navigation', () => {
  vi.useFakeTimers();
  const resources = createAttemptResources();
  handOffAttempt(session, resources);
  expect(takeAttemptLaunch('other')).toBeUndefined();
  handOffAttempt(session, resources);
  vi.advanceTimersByTime(16000);
  expect(takeAttemptLaunch('attempt')).toBeUndefined();
});
