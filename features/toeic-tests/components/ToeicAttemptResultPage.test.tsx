// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { mount } from '../../synonym-practice/components/test-utils/dom';
import { ToeicAttemptResultPage } from './ToeicAttemptResultPage';
import { getToeicAttemptResult } from '../services/toeicSubmissionService';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('../services/toeicSubmissionService', () => ({
  getToeicAttemptResult: vi.fn(),
}));

it('renders 4 ResultMetric cards with non-blocking stagger classes and 0/40/80/120ms delays', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.mocked(getToeicAttemptResult).mockResolvedValue({
    attemptId: 'a1',
    testId: 't1',
    mode: 'exam',
    submittedAt: new Date('2026-12-06T10:00:00.000Z').toISOString(),
    totalQuestions: 200,
    answeredQuestions: 195,
    correctQuestions: 160,
    incorrectQuestions: 35,
    unansweredQuestions: 5,
    listeningCorrect: 85,
    listeningTotal: 100,
    readingCorrect: 75,
    readingTotal: 100,
  });

  const dom = await mount(<ToeicAttemptResultPage attemptId="a1" />);
  try {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const metrics = Array.from(dom.container.querySelectorAll<HTMLElement>('[data-toeic-result-metric]'));
    expect(metrics).toHaveLength(4);
    expect(metrics.map((m) => m.className.includes('toeic-result-stagger'))).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(metrics.map((m) => m.style.animationDelay)).toEqual(['0ms', '40ms', '80ms', '120ms']);
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});
