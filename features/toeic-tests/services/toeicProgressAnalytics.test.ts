import { describe, expect, it } from 'vitest';
import type { ToeicAttemptHistoryItem } from '../historyContracts';
import {
  buildFallbackProgressAnalytics,
  computeStudyStreak,
  estimateToeicSectionScore,
  estimateToeicTotalScore,
} from './toeicProgressAnalytics';

function makeItem(overrides: Partial<ToeicAttemptHistoryItem>): ToeicAttemptHistoryItem {
  return {
    attemptId: 'a1',
    testId: 't1',
    testName: 'Test 1',
    setName: 'ETS',
    source: 'ETS',
    mode: 'practice',
    status: 'submitted',
    selectedParts: [5],
    startedAt: '2026-12-06T08:00:00.000Z',
    submittedAt: '2026-12-06T08:20:00.000Z',
    totalQuestions: 30,
    answeredQuestions: 30,
    correctQuestions: 24,
    listeningCorrect: 0,
    listeningTotal: 0,
    readingCorrect: 24,
    readingTotal: 30,
    ...overrides,
  };
}

describe('toeicProgressAnalytics', () => {
  it('estimates TOEIC section (5-495) and total (10-990) scores in steps of 5', () => {
    expect(estimateToeicSectionScore(0, 100)).toBe(5);
    expect(estimateToeicSectionScore(100, 100)).toBe(495);
    expect(estimateToeicSectionScore(50, 100)).toBe(250);
    expect(estimateToeicTotalScore(80, 100, 70, 100)).toBe(745);
    expect(estimateToeicTotalScore(0, 0, 0, 0)).toBeNull();
  });

  it('computes consecutive study streak ending today or yesterday', () => {
    expect(computeStudyStreak(['2026-12-06', '2026-12-05', '2026-12-04', '2026-12-02'], '2026-12-06')).toBe(3);
    expect(computeStudyStreak(['2026-12-05', '2026-12-04'], '2026-12-06')).toBe(2);
    expect(computeStudyStreak(['2026-12-03'], '2026-12-06')).toBe(0);
  });

  it('aggregates practice metrics, weakest part, and daily points cleanly in fallback mode', () => {
    const analytics = buildFallbackProgressAnalytics(
      [
        makeItem({
          attemptId: 'a1',
          selectedParts: [5],
          answeredQuestions: 30,
          correctQuestions: 15,
          readingCorrect: 15,
          readingTotal: 30,
          startedAt: '2026-12-05T08:00:00.000Z',
          submittedAt: '2026-12-05T08:15:00.000Z',
        }),
        makeItem({
          attemptId: 'a2',
          selectedParts: [2],
          answeredQuestions: 25,
          correctQuestions: 22,
          listeningCorrect: 22,
          listeningTotal: 25,
          readingCorrect: 0,
          readingTotal: 0,
          startedAt: '2026-12-06T09:00:00.000Z',
          submittedAt: '2026-12-06T09:10:00.000Z',
        }),
        makeItem({
          attemptId: 'exam-1',
          mode: 'exam',
          selectedParts: [1, 2, 3, 4, 5, 6, 7],
          answeredQuestions: 200,
          correctQuestions: 160,
        }),
      ],
      'practice',
      30,
      new Set(),
      '2026-12-06',
    );

    expect(analytics.totalAttempts).toBe(2);
    expect(analytics.totalAnswered).toBe(55);
    expect(analytics.totalCorrect).toBe(37);
    expect(analytics.totalWrong).toBe(18);
    expect(analytics.accuracyPercent).toBe(67);
    expect(analytics.hasMeasuredDuration).toBe(false);
    expect(analytics.totalDurationMinutes).toBeNull();
    expect(analytics.streakDays).toBe(2);
    expect(analytics.weakestPart?.part).toBe(5);
    expect(analytics.weakestPart?.accuracyPercent).toBe(50);
    expect(analytics.daily).toHaveLength(2);
  });
});
