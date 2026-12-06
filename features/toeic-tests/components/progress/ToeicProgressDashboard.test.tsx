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
    distinctTests: 2,
    totalAnswered: 120,
    totalCorrect: 90,
    totalWrong: 30,
    accuracyPercent: 75,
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
      { part: 1, totalQuestions: 6, answeredQuestions: 6, correctQuestions: 5, accuracyPercent: 83 },
      { part: 2, totalQuestions: 25, answeredQuestions: 25, correctQuestions: 20, accuracyPercent: 80 },
      { part: 3, totalQuestions: 0, answeredQuestions: 0, correctQuestions: 0, accuracyPercent: null },
      { part: 4, totalQuestions: 0, answeredQuestions: 0, correctQuestions: 0, accuracyPercent: null },
      { part: 5, totalQuestions: 30, answeredQuestions: 30, correctQuestions: 15, accuracyPercent: 50 },
      { part: 6, totalQuestions: 0, answeredQuestions: 0, correctQuestions: 0, accuracyPercent: null },
      { part: 7, totalQuestions: 0, answeredQuestions: 0, correctQuestions: 0, accuracyPercent: null },
    ],
    daily: [
      { day: '2026-12-05', attempts: 2, answeredQuestions: 60, correctQuestions: 42, accuracyPercent: 70, estimatedScore: 690, durationMinutes: 40 },
      { day: '2026-12-06', attempts: 2, answeredQuestions: 60, correctQuestions: 48, accuracyPercent: 80, estimatedScore: 760, durationMinutes: 45 },
    ],
    weakestPart: { part: 5, totalQuestions: 30, answeredQuestions: 30, correctQuestions: 15, accuracyPercent: 50 },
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
      expect(dom.container.textContent).toContain('Listening (Part 1–4)');
      expect(dom.container.textContent).toContain('80% (48/60)');
      expect(dom.container.querySelector('svg[aria-label="Biểu đồ xu hướng tiến bộ theo ngày"]')).toBeTruthy();

      const weakBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Luyện ngay Part 5'),
      )!;
      expect(weakBtn).toBeTruthy();
      await click(weakBtn);
      expect(onPracticeWeakPart).toHaveBeenCalledWith(5);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
