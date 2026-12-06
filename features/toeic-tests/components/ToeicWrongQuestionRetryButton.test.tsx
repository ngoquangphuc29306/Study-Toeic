// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { ToeicHistoryError } from '../historyContracts';
import { ToeicWrongQuestionRetryButton } from './ToeicWrongQuestionRetryButton';

const mockPush = vi.fn();
const mockStartWrong = vi.fn();
const mockGetProgress = vi.fn();
const mockAbandon = vi.fn();
const mockGetSession = vi.fn();
const mockGetReview = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));
vi.mock('../services/toeicHistoryService', () => ({
  startToeicWrongQuestionAttempt: (...args: unknown[]) => mockStartWrong(...args),
  getToeicTestProgress: (...args: unknown[]) => mockGetProgress(...args),
}));
vi.mock('../services/toeicAttemptService', () => ({
  abandonToeicAttempt: (...args: unknown[]) => mockAbandon(...args),
  getToeicAttemptSession: (...args: unknown[]) => mockGetSession(...args),
}));
vi.mock('../services/toeicSubmissionService', () => ({
  getToeicAttemptReview: (...args: unknown[]) => mockGetReview(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockGetReview.mockResolvedValue({
    attemptId: 'src-1',
    testId: 't1',
    submittedAt: '2026-12-06T08:00:00.000Z',
    items: [
      { questionId: 'q1', passageId: null, part: 1, questionNumber: 1, selectedAnswer: 'B', correctAnswer: 'A', isCorrect: false, isFlagged: false },
      { questionId: 'q2', passageId: null, part: 1, questionNumber: 2, selectedAnswer: 'C', correctAnswer: 'A', isCorrect: false, isFlagged: false },
      { questionId: 'q3', passageId: null, part: 2, questionNumber: 7, selectedAnswer: 'A', correctAnswer: 'A', isCorrect: true, isFlagged: false },
    ],
  });
});

describe('ToeicWrongQuestionRetryButton (Approach 3 via progress + session RPCs)', () => {
  it('auto-resumes immediately when the active practice session matches the wrong-question retry scope', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockStartWrong.mockRejectedValueOnce(new ToeicHistoryError('DUPLICATE_ACTIVE_ATTEMPT', 'duplicate'));
    mockGetProgress.mockResolvedValueOnce([{ testId: 't1', hasActiveAttempt: true, latestAttemptId: 'retry-open-1' }]);
    mockGetSession.mockResolvedValueOnce({
      attemptId: 'retry-open-1',
      mode: 'practice',
      status: 'in_progress',
      totalQuestions: 2,
      selectedParts: [1],
    });

    const dom = await mount(<ToeicWrongQuestionRetryButton sourceAttemptId="src-1" testId="t1" />);
    try {
      await click(dom.container.querySelector('button')!);
      const confirmBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Bắt đầu làm lại'),
      )!;
      await click(confirmBtn);

      expect(mockGetProgress).toHaveBeenCalledWith(['t1']);
      expect(mockGetSession).toHaveBeenCalledWith('retry-open-1');
      expect(mockPush).toHaveBeenCalledWith('/app/tests/attempts/retry-open-1');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('offers Resume or Abandon & Replace when a different practice session is active', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockStartWrong
      .mockRejectedValueOnce(new ToeicHistoryError('DUPLICATE_ACTIVE_ATTEMPT', 'duplicate'))
      .mockResolvedValueOnce({ attemptId: 'retry-fresh-2' });
    mockGetProgress.mockResolvedValueOnce([{ testId: 't1', hasActiveAttempt: true, latestAttemptId: 'other-practice-9' }]);
    mockGetSession.mockResolvedValueOnce({
      attemptId: 'other-practice-9',
      mode: 'practice',
      status: 'in_progress',
      totalQuestions: 200,
      selectedParts: [1, 2, 3, 4, 5, 6, 7],
    });
    mockAbandon.mockResolvedValueOnce({});

    const dom = await mount(<ToeicWrongQuestionRetryButton sourceAttemptId="src-1" testId="t1" />);
    try {
      await click(dom.container.querySelector('button')!);
      const confirmBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Bắt đầu làm lại'),
      )!;
      await click(confirmBtn);

      const resumeBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Tiếp tục phiên đang làm'),
      );
      const replaceBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Hủy phiên cũ & Tạo phiên mới'),
      )!;
      expect(resumeBtn).toBeTruthy();
      expect(replaceBtn).toBeTruthy();

      await click(replaceBtn);
      expect(mockAbandon).toHaveBeenCalledWith('other-practice-9');
      expect(mockPush).toHaveBeenCalledWith('/app/tests/attempts/retry-fresh-2');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
