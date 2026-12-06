// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import type { ToeicAttemptSession } from '../attemptContracts';
import type { ToeicTestPartPayload } from '../readContracts';
import { ToeicAttemptWorkspace } from './ToeicAttemptWorkspace';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const mockGetSession = vi.fn<() => Promise<ToeicAttemptSession>>();
const mockSaveAnswers = vi.fn();
const mockGetPart = vi.fn<(testId: string, part: number) => Promise<ToeicTestPartPayload>>();
const mockCreateAnnotation = vi.fn();
const mockCheckPracticeAnswer = vi.fn();

vi.mock('../services/toeicLearningService', () => ({
  checkToeicPracticeAnswer: (...args: unknown[]) => mockCheckPracticeAnswer(...args),
}));

vi.mock('../services/toeicAttemptService', () => ({
  getToeicAttemptSession: (...args: unknown[]) => mockGetSession(...(args as [])),
  abandonToeicAttempt: vi.fn(),
  recordToeicActiveDuration: vi.fn(),
  saveToeicAttemptAnswers: (...args: unknown[]) => mockSaveAnswers(...args),
}));

vi.mock('../services/toeicTestReadService', () => ({
  getPublishedToeicTestPart: (testId: string, part: number) => mockGetPart(testId, part),
}));

vi.mock('../services/toeicToolService', () => ({
  listToeicAnnotations: vi.fn().mockResolvedValue([]),
  createToeicAnnotatorAnnotation: (...args: unknown[]) => mockCreateAnnotation(...args),
  deleteToeicAnnotation: vi.fn(),
  lookupToeicTerm: vi.fn(),
  listToeicNotes: vi.fn().mockResolvedValue([]),
  upsertToeicNote: vi.fn(),
  deleteToeicNote: vi.fn(),
}));

vi.mock('../services/toeicMediaClient', () => ({
  createBrowserToeicMediaClient: () => ({ get: vi.fn(), clear: vi.fn() }),
}));

function makePart5Payload(): ToeicTestPartPayload {
  return {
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
  };
}

async function flushUi() {
  await act(async () => {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockSaveAnswers.mockResolvedValue({ attemptId: 'a1', saved: [], serverNow: new Date().toISOString() });
  mockGetSession.mockResolvedValue({
    attemptId: 'a1',
    testId: 't1',
    mode: 'practice',
    status: 'in_progress',
    selectedParts: [5],
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    totalQuestions: 2,
    questions: [
      { questionId: 'q101', part: 5, position: 0 },
      { questionId: 'q102', part: 5, position: 1 },
    ],
    answers: [],
    serverNow: new Date().toISOString(),
    remainingSeconds: null,
  });
  mockGetPart.mockResolvedValue(makePart5Payload());
});

it('renders 2px GPU progressbar that updates aria-valuenow and scaleX when an answer is selected', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    const bar = dom.container.querySelector<HTMLElement>('[role="progressbar"]');
    expect(bar).toBeTruthy();
    expect(bar!.getAttribute('aria-valuenow')).toBe('0');
    expect(bar!.getAttribute('aria-valuemax')).toBe('2');
    const fill = bar!.firstElementChild as HTMLElement;
    expect(fill.style.transform).toBe('scaleX(0)');

    const optionA = Array.from(dom.container.querySelectorAll<HTMLElement>('[role="group"] [role="button"]')).find(
      (btn) => btn.textContent?.includes('(A)'),
    )!;
    expect(optionA.className).toContain('toeic-option');
    await click(optionA);

    expect(bar!.getAttribute('aria-valuenow')).toBe('1');
    expect(fill.style.transform).toBe('scaleX(0.5)');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('toggles immediate-answer switch using GPU translate-x-4 instead of layout justify-end', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    const sw = dom.container.querySelector<HTMLButtonElement>('[role="switch"]')!;
    expect(sw.getAttribute('aria-checked')).toBe('true');
    const thumb = sw.querySelector('span > span') as HTMLElement;
    expect(thumb.className).toContain('translate-x-4');

    await click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(thumb.className).toContain('translate-x-0');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('highlights text directly on an answer option with RPC-safe documentIndex null without selecting the option', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mockCreateAnnotation.mockResolvedValue({
    id: 'ann-opt-a',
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
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    // Open Annotator toolbar and activate Highlight tool
    const annotatorBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
      (btn) => btn.textContent?.includes('Annotator'),
    )!;
    await click(annotatorBtn);
    const highlightBtn = document.querySelector<HTMLButtonElement>('button[aria-label="Highlight"]')!;
    expect(highlightBtn).toBeTruthy();
    await click(highlightBtn);

    // Answer option row is a div[role="button"] (not native <button>) so Chromium allows drag-selecting text
    const optionRowA = Array.from(dom.container.querySelectorAll<HTMLElement>('[role="group"] [role="button"]')).find(
      (el) => el.textContent?.includes('(A)'),
    )!;
    expect(optionRowA.tagName).toBe('DIV');
    expect(optionRowA.getAttribute('data-toeic-anchor-id')).toBe('anchor:q:q101:option:A');
    expect(dom.container.querySelector('[data-toeic-annotation-surface="right"]')).toBeTruthy();
    expect(dom.container.querySelector('[data-toeic-anchor-id="anchor:q:q101:stem"]')).toBeTruthy();

    const optionSpan = optionRowA.querySelector<HTMLElement>('[data-toeic-answer-text]')!;
    expect(optionSpan.getAttribute('data-toeic-text-target')).toBe('question');
    expect(optionSpan.getAttribute('data-toeic-text-target-id')).toBe('q101');
    expect(optionSpan.getAttribute('data-toeic-option-key')).toBe('A');
    expect(optionSpan.getAttribute('data-toeic-document-index')).toBeNull();

    // Drag-select "arrives" inside option A and fire mouseup
    const textNode = document.createTreeWalker(optionSpan, NodeFilter.SHOW_TEXT).nextNode()!;
    const range = document.createRange();
    range.setStart(textNode, 0);
    range.setEnd(textNode, 7);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);

    const lookupSurface = dom.container.querySelector<HTMLElement>('[data-toeic-lookup-content]')!;
    await act(async () => {
      lookupSurface.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockCreateAnnotation).toHaveBeenCalledWith(
      expect.objectContaining({
        testId: 't1',
        questionId: 'q101',
        passageId: null,
        documentIndex: null,
        annotationType: 'highlight',
        quote: 'arrives',
        comment: 'option:A',
      }),
    );

    // Highlight mark renders ONLY in option A, not in stem or option B
    expect(optionRowA.querySelector('mark')?.textContent).toBe('arrives');
    expect(dom.container.querySelector('h2 mark')).toBeNull();
    const optionRowB = Array.from(dom.container.querySelectorAll<HTMLElement>('[role="group"] [role="button"]')).find(
      (el) => el.textContent?.includes('(B)'),
    )!;
    expect(optionRowB.querySelector('mark')).toBeNull();

    // Selecting text while annotating did NOT change the chosen answer
    expect(optionRowA.getAttribute('aria-pressed')).toBe('false');
  } finally {
    window.getSelection()?.removeAllRanges();
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('holds feedback, transcript and translation in combo Parts (3, 4, 6, 7) until all group questions are answered', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mockCheckPracticeAnswer.mockReset();
  mockCheckPracticeAnswer.mockImplementation(async ({ questionId }: { questionId: string }) => ({
    questionId,
    selectedAnswer: 'A',
    correctAnswer: 'A',
    isCorrect: true,
    explanationEn: null,
    explanationVi: `Giải thích ${questionId}`,
    aiExplanation: null,
    transcript: 'M: Hello from transcript.',
    translation: 'Bản dịch đầy đủ của đoạn.',
    vocabulary: null,
  }));
  mockGetSession.mockResolvedValue({
    attemptId: 'a-combo',
    testId: 't1',
    mode: 'practice',
    status: 'in_progress',
    selectedParts: [6],
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    totalQuestions: 2,
    questions: [
      { questionId: 'q131', part: 6, position: 131 },
      { questionId: 'q132', part: 6, position: 132 },
    ],
    answers: [],
    serverNow: new Date().toISOString(),
    remainingSeconds: null,
  });
  mockGetPart.mockResolvedValue({
    test: { id: 't1', name: 'ETS Test 1', setName: 'ETS', year: 2024, source: 'ETS', durationSeconds: 7200 },
    part: 6,
    passages: [
      {
        id: 'p131',
        part: 6,
        section: 'reading',
        title: 'Questions 131-132',
        passageType: 'announcement',
        content: { documents: [{ title: 'Notice', body: 'Hello ____131____ world ____132____.' }] },
        audioPath: null,
        imagePath: null,
        position: 1,
      },
    ],
    questions: [
      {
        id: 'q131',
        passageId: 'p131',
        part: 6,
        section: 'reading',
        questionNumber: 131,
        questionText: '131.',
        options: { A: 'opt1', B: 'opt2', C: 'opt3', D: 'opt4' },
        audioPath: null,
        imagePath: null,
        position: 131,
      },
      {
        id: 'q132',
        passageId: 'p131',
        part: 6,
        section: 'reading',
        questionNumber: 132,
        questionText: '132.',
        options: { A: 'optA', B: 'optB', C: 'optC', D: 'optD' },
        audioPath: null,
        imagePath: null,
        position: 132,
      },
    ],
  });

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a-combo" />);
  try {
    await flushUi();
    // Answer only the first question (q131)
    const groups = Array.from(dom.container.querySelectorAll<HTMLElement>('[role="group"]'));
    expect(groups).toHaveLength(2);
    const q131OptA = groups[0]!.querySelector<HTMLElement>('[role="button"]')!;
    await click(q131OptA);
    await flushUi();

    // Must NOT grade or reveal translation yet while q132 is unanswered
    expect(mockCheckPracticeAnswer).not.toHaveBeenCalled();
    expect(dom.container.textContent).not.toContain('Bản dịch đầy đủ của đoạn.');
    expect(dom.container.textContent).toContain('Đã chọn 1/2');

    // Now answer the second question (q132) to complete the combo
    const q132OptA = groups[1]!.querySelector<HTMLElement>('[role="button"]')!;
    await click(q132OptA);
    await flushUi();

    // Now both questions are graded and translation + explanations are revealed
    expect(mockCheckPracticeAnswer).toHaveBeenCalledTimes(2);
    expect(dom.container.textContent).toContain('Bản dịch đầy đủ của đoạn.');
    expect(dom.container.textContent).toContain('Giải thích q131');
    expect(dom.container.textContent).toContain('Giải thích q132');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});
