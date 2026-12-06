// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../../synonym-practice/components/test-utils/dom';
import type { ToeicProgressAnalytics } from '../../services/toeicProgressAnalytics';
import { ToeicProgressDashboard } from './ToeicProgressDashboard';

const mockGetAnalytics = vi.fn<() => Promise<ToeicProgressAnalytics>>();

vi.mock('../../services/toeicProgressAnalytics', () => ({
  getToeicProgressAnalytics: (...args: unknown[]) => mockGetAnalytics(...(args as [])),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockGetAnalytics.mockResolvedValue({
    mode: 'practice',
    days: 30,
    source: 'server',
    totalAttempts: 4,
    inProgressAttempts: 1,
    inProgress: {
      attempts: 1,
      answeredQuestions: 12,
      totalQuestions: 200,
      remainingQuestions: 188,
      checkedQuestions: 10,
      correctQuestions: 8,
      latestAttemptId: 'a-live',
      latestTestId: 't1',
    },
    distinctTests: 2,
    totalAnswered: 120,
    checkedAnswered: 120,
    totalCorrect: 90,
    totalWrong: 30,
    totalUnanswered: 0,
    accuracyPercent: 75,
    hasMeasuredDuration: true,
    totalDurationMinutes: 85,
    listeningCorrect: 48,
    listeningTotal: 60,
    listeningAccuracy: 80,
    readingCorrect: 42,
    readingTotal: 60,
    readingAccuracy: 70,
    bestEstimatedScore: 760,
    avgEstimatedScore: 720,
    streakDays: 5,
    parts: [
      { part: 1, totalQuestions: 6, answeredQuestions: 6, checkedQuestions: 6, correctQuestions: 5, practiceReps: 6, isCompleted: true, accuracyPercent: 83 },
      { part: 2, totalQuestions: 25, answeredQuestions: 12, checkedQuestions: 12, correctQuestions: 10, practiceReps: 15, isCompleted: false, accuracyPercent: 83 },
      { part: 3, totalQuestions: 39, answeredQuestions: 12, checkedQuestions: 10, correctQuestions: 8, practiceReps: 12, isCompleted: false, accuracyPercent: 80 },
      { part: 4, totalQuestions: 30, answeredQuestions: 0, checkedQuestions: 0, correctQuestions: 0, practiceReps: 0, isCompleted: false, accuracyPercent: null },
      { part: 5, totalQuestions: 30, answeredQuestions: 30, checkedQuestions: 30, correctQuestions: 15, practiceReps: 30, isCompleted: true, accuracyPercent: 50 },
      { part: 6, totalQuestions: 16, answeredQuestions: 0, checkedQuestions: 0, correctQuestions: 0, practiceReps: 0, isCompleted: false, accuracyPercent: null },
      { part: 7, totalQuestions: 54, answeredQuestions: 0, checkedQuestions: 0, correctQuestions: 0, practiceReps: 0, isCompleted: false, accuracyPercent: null },
    ],
    daily: [
      { day: '2026-12-05', attempts: 2, answeredQuestions: 60, correctQuestions: 42, accuracyPercent: 70, estimatedScore: 690, durationMinutes: 40 },
      { day: '2026-12-06', attempts: 2, answeredQuestions: 60, correctQuestions: 48, accuracyPercent: 80, estimatedScore: 760, durationMinutes: 45 },
    ],
    weakestPart: { part: 5, totalQuestions: 30, answeredQuestions: 30, checkedQuestions: 30, correctQuestions: 15, practiceReps: 30, isCompleted: true, accuracyPercent: 50 },
  });
});

describe('ToeicProgressDashboard', () => {
  it('renders real KPIs, streak badge, daily SVG chart, skill bars, and weakest-part CTA', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onPracticeWeakPart = vi.fn();
    const dom = await mount(
      <ToeicProgressDashboard
        tests={[
          {
            id: 't1',
            name: 'Test 1',
            setName: 'ETS',
            year: 2026,
            source: 'ETS',
            durationSeconds: 7200,
            totalQuestions: 200,
            publishedAt: '2026-01-01T00:00:00.000Z',
          },
        ]}
        progressByTest={new Map()}
        progressLoading={false}
        progressError={null}
        visibilityBusy={new Set()}
        onVisibilityChange={vi.fn()}
        onPracticeWeakPart={onPracticeWeakPart}
      />,
    );
    try {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });

      expect(dom.container.textContent).toContain('Chuỗi 5 ngày');
      expect(dom.container.textContent).toContain('75%');
      expect(dom.container.textContent).toContain('1g 25p');
      expect(dom.container.textContent).toContain('8/10 câu đã kiểm tra trả lời đúng');
      expect(dom.container.textContent).toContain('Hoàn thành 6/6 câu');
      expect(dom.container.textContent).toContain('Đã trả lời 12/39 câu');
      expect(dom.container.textContent).toContain('15 lượt luyện');
      expect(dom.container.textContent).toContain('Listening (Part 1–4)');
      expect(dom.container.textContent).toContain('80% (48/60)');
      expect(dom.container.querySelector('svg[aria-label="Biểu đồ xu hướng tiến bộ theo ngày"]')).toBeTruthy();

      const weakBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Luyện ngay Part 5'),
      )!;
      expect(weakBtn).toBeTruthy();
      await click(weakBtn);
      expect(onPracticeWeakPart).toHaveBeenCalledWith(5, 't1');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('scopes analytics by provided tests and recommends the first test that has not completed the weak part', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const onPracticeWeakPart = vi.fn();
    const progressByTest = new Map([
      [
        't1',
        {
          testId: 't1',
          submittedAttempts: 1,
          latestAttemptId: 'a1',
          latestSubmittedAt: '2026-12-06T00:00:00.000Z',
          latestCorrectQuestions: 25,
          latestTotalQuestions: 30,
          bestExamCorrectQuestions: null,
          bestExamTotalQuestions: null,
          bestPracticeCorrectQuestions: 25,
          bestPracticeTotalQuestions: 30,
          completedParts: [5] as const,
          hiddenFromProgress: false,
        },
      ],
      [
        't2',
        {
          testId: 't2',
          submittedAttempts: 0,
          latestAttemptId: null,
          latestSubmittedAt: null,
          latestCorrectQuestions: null,
          latestTotalQuestions: null,
          bestExamCorrectQuestions: null,
          bestExamTotalQuestions: null,
          bestPracticeCorrectQuestions: null,
          bestPracticeTotalQuestions: null,
          completedParts: [] as const,
          hiddenFromProgress: false,
        },
      ],
    ]);

    const dom = await mount(
      <ToeicProgressDashboard
        tests={[
          {
            id: 't1',
            name: 'Test 1',
            setName: 'ETS 2026',
            year: 2026,
            source: 'ETS',
            durationSeconds: 7200,
            totalQuestions: 200,
            publishedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 't2',
            name: 'Test 2',
            setName: 'ETS 2026',
            year: 2026,
            source: 'ETS',
            durationSeconds: 7200,
            totalQuestions: 200,
            publishedAt: '2026-01-02T00:00:00.000Z',
          },
        ]}
        progressByTest={progressByTest}
        progressLoading={false}
        progressError={null}
        visibilityBusy={new Set()}
        onVisibilityChange={vi.fn()}
        onPracticeWeakPart={onPracticeWeakPart}
      />,
    );
    try {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });

      // Scopes analytics call to both tests in the current set
      expect(mockGetAnalytics).toHaveBeenCalledWith('practice', 30, expect.any(Set), ['t1', 't2']);

      // Smart default selects Test 2 (since Test 1 already completed Part 5)
      const weakBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Luyện ngay Part 5'),
      )!;
      await click(weakBtn);
      expect(onPracticeWeakPart).toHaveBeenCalledWith(5, 't2');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
