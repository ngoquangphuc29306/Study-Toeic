// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import type { ToeicAttemptReview } from '../submissionContracts';
import type { ToeicAttemptReviewLearningContent } from '../learningContracts';
import type { ToeicTestPartPayload } from '../readContracts';
import { ToeicAttemptReviewPage } from './ToeicAttemptReviewPage';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const mockGetReview = vi.fn<() => Promise<ToeicAttemptReview>>();
const mockGetReviewContent = vi.fn<() => Promise<ToeicAttemptReviewLearningContent>>();
const mockGetPart = vi.fn<(testId: string, part: number) => Promise<ToeicTestPartPayload>>();
const mockListAnnotations = vi.fn();
const mockCreateAnnotation = vi.fn();
const mockDeleteAnnotation = vi.fn();

vi.mock('../services/toeicSubmissionService', () => ({
  getToeicAttemptReview: () => mockGetReview(),
}));
vi.mock('../services/toeicLearningService', () => ({
  getToeicAttemptReviewContent: () => mockGetReviewContent(),
}));
vi.mock('../services/toeicTestReadService', () => ({
  getPublishedToeicTestPart: (testId: string, part: number) => mockGetPart(testId, part),
}));
vi.mock('../services/toeicToolService', () => ({
  listToeicAnnotations: (...args: unknown[]) => mockListAnnotations(...args),
  createToeicAnnotatorAnnotation: (...args: unknown[]) => mockCreateAnnotation(...args),
  deleteToeicAnnotation: (...args: unknown[]) => mockDeleteAnnotation(...args),
  lookupToeicTerm: vi.fn(),
  listToeicNotes: vi.fn().mockResolvedValue([]),
  upsertToeicNote: vi.fn(),
  deleteToeicNote: vi.fn(),
}));
vi.mock('../services/toeicMediaClient', () => ({
  createBrowserToeicMediaClient: () => ({ get: vi.fn(), clear: vi.fn() }),
}));

async function flushUi() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetReview.mockResolvedValue({
    attemptId: 'att-exam-1',
    testId: 't1',
    submittedAt: '2026-12-06T08:00:00.000Z',
    items: [
      {
        questionId: 'q101',
        passageId: null,
        part: 5,
        questionNumber: 101,
        selectedAnswer: 'B',
        correctAnswer: 'A',
        isCorrect: false,
        isFlagged: true,
      },
      {
        questionId: 'q102',
        passageId: null,
        part: 5,
        questionNumber: 102,
        selectedAnswer: 'A',
        correctAnswer: 'A',
        isCorrect: true,
        isFlagged: false,
      },
    ],
  });
  mockGetReviewContent.mockResolvedValue({
    attemptId: 'att-exam-1',
    testId: 't1',
    passages: [],
    questions: [
      {
        questionId: 'q101',
        explanationEn: 'Present simple after singular subject.',
        explanationVi: 'Chia hiện tại đơn.',
        aiExplanation: null,
        transcript: null,
        translation: null,
        vocabulary: null,
      },
      {
        questionId: 'q102',
        explanationEn: null,
        explanationVi: 'Giới từ in the office.',
        aiExplanation: null,
        transcript: null,
        translation: null,
        vocabulary: null,
      },
    ],
  });
  mockGetPart.mockResolvedValue({
    test: { id: 't1', name: 'ETS Test 1', setName: 'ETS', year: 2024, source: 'ETS', durationSeconds: 7200 },
    part: 5,
    passages: [],
    questions: [
      {
        id: 'q101',
        passageId: null,
        part: 5,
        section: 'reading',
        questionNumber: 101,
        questionText: 'The report _____ tomorrow.',
        options: { A: 'arrives', B: 'arrive', C: 'arriving', D: 'arrived' },
        audioPath: null,
        imagePath: null,
        position: 101,
      },
      {
        id: 'q102',
        passageId: null,
        part: 5,
        section: 'reading',
        questionNumber: 102,
        questionText: 'She works _____ the office.',
        options: { A: 'in', B: 'on', C: 'at', D: 'to' },
        audioPath: null,
        imagePath: null,
        position: 102,
      },
    ],
  });
  mockListAnnotations.mockResolvedValue([
    {
      id: 'existing-note',
      testId: 't1',
      questionId: 'q101',
      passageId: null,
      documentIndex: null,
      startOffset: 0,
      endOffset: 1,
      quote: '[annotation]',
      style: 'highlight',
      annotationType: 'text',
      color: '#EF4444',
      strokeWidth: 2,
      geometry: { kind: 'box', x: 0.1, y: 0.1, width: 0.2, height: 0.08 },
      textContent: 'Chú ý chủ ngữ số ít',
      comment: 'anchor:q:q101:option:A',
      createdAt: '2026-12-06T08:00:00.000Z',
      updatedAt: '2026-12-06T08:00:00.000Z',
    },
  ]);
  mockCreateAnnotation.mockResolvedValue({
    id: 'new-hl',
    testId: 't1',
    questionId: 'q101',
    passageId: null,
    documentIndex: null,
    startOffset: 0,
    endOffset: 7,
    quote: 'arrives',
    style: 'highlight',
    annotationType: 'highlight',
    color: '#FDE68A',
    strokeWidth: 2,
    geometry: null,
    textContent: null,
    comment: 'option:A',
    createdAt: '2026-12-06T08:05:00.000Z',
    updatedAt: '2026-12-06T08:05:00.000Z',
  });
});

describe('ToeicAttemptReviewPage 1:1 split-pane workspace', () => {
  it('renders one active question group at a time with status filters and block-anchored annotations even for exam reviews', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const dom = await mount(<ToeicAttemptReviewPage attemptId="att-exam-1" />);
    try {
      await flushUi();

      // Shows Q101 as active, NOT Q102 stacked below it
      expect(dom.container.textContent).toContain('The report _____ tomorrow.');
      expect(dom.container.textContent).not.toContain('She works _____ the office.');

      // Existing block-anchored text note is portaled into Option A
      const anchorA = dom.container.querySelector<HTMLElement>('[data-toeic-anchor-id="anchor:q:q101:option:A"]');
      expect(anchorA).toBeTruthy();
      expect(anchorA!.textContent).toContain('Chú ý chủ ngữ số ít');

      // Status filter "Đúng" switches to Q102; "Bỏ trống" shows clean empty state
      const correctFilter = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (btn) => btn.textContent?.trim().startsWith('Đúng'),
      )!;
      await click(correctFilter);
      expect(dom.container.textContent).toContain('She works _____ the office.');

      const unansweredFilter = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (btn) => btn.textContent?.trim().startsWith('Bỏ trống'),
      )!;
      await click(unansweredFilter);
      expect(dom.container.textContent).toContain('Không có câu hỏi phù hợp');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('allows opening Annotator and highlighting an answer option directly during review', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const dom = await mount(<ToeicAttemptReviewPage attemptId="att-exam-1" />);
    try {
      await flushUi();

      const annotatorBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (btn) => btn.textContent?.includes('Annotator'),
      )!;
      expect(annotatorBtn).toBeTruthy();
      await click(annotatorBtn);

      const highlightBtn = document.querySelector<HTMLButtonElement>('button[aria-label="Highlight"]')!;
      expect(highlightBtn).toBeTruthy();
      await click(highlightBtn);

      const optionSpan = dom.container.querySelector<HTMLElement>('[data-toeic-option-key="A"]')!;
      const textNode = document.createTreeWalker(optionSpan, NodeFilter.SHOW_TEXT).nextNode()!;
      const range = document.createRange();
      range.setStart(textNode, 0);
      range.setEnd(textNode, 7);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);

      const surface = dom.container.querySelector<HTMLElement>('[data-toeic-lookup-content]')!;
      await act(async () => {
        surface.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mockCreateAnnotation).toHaveBeenCalledWith(
        expect.objectContaining({
          testId: 't1',
          questionId: 'q101',
          documentIndex: null,
          annotationType: 'highlight',
          quote: 'arrives',
          comment: 'option:A',
        }),
      );
      expect(optionSpan.querySelector('mark')?.textContent).toBe('arrives');
    } finally {
      window.getSelection()?.removeAllRanges();
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
