// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { button, click, mount } from '../../synonym-practice/components/test-utils/dom';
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
const mockDeleteAnnotation = vi.fn();
const mockListAnnotations = vi.fn();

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
  listToeicAnnotations: (...args: unknown[]) => mockListAnnotations(...args),
  createToeicAnnotatorAnnotation: vi.fn(),
  deleteToeicAnnotation: (...args: unknown[]) => mockDeleteAnnotation(...args),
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

function makePart7Payload(): ToeicTestPartPayload {
  return {
    test: { id: 't1', name: 'ETS Test 1', setName: 'ETS', year: 2024, source: 'ETS', durationSeconds: 7200 },
    part: 7,
    passages: [
      {
        id: 'p1',
        part: 7,
        passageType: 'email',
        title: 'Questions 147-148 refer to the following e-mail.',
        content: { documents: [{ type: 'email', title: null, body: 'Hello team, the meeting is on Friday.' }] },
        audioPath: null,
        imagePath: null,
        position: 1,
      },
    ],
    questions: [
      {
        id: 'q147',
        passageId: 'p1',
        part: 7,
        section: 'reading',
        questionNumber: 147,
        questionText: 'What is the email about?',
        options: { A: 'Meeting', B: 'Budget', C: 'Hiring', D: 'Travel' },
        audioPath: null,
        imagePath: null,
        position: 147,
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
  window.localStorage.clear();
  mockListAnnotations.mockResolvedValue([]);
  mockSaveAnswers.mockResolvedValue({ attemptId: 'a1', saved: [], serverNow: new Date().toISOString() });
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  Element.prototype.scrollIntoView = vi.fn();
});

it('renders centered single-column layout for Part 5 without empty left placeholder', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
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

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    expect(dom.container.querySelector('[role="separator"]')).toBeNull();
    expect(dom.container.textContent).not.toContain('Nội dung hỗ trợ của câu hỏi sẽ hiển thị');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('renders resizable split pane with separator for Part 7', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mockGetSession.mockResolvedValue({
    attemptId: 'a1',
    testId: 't1',
    mode: 'practice',
    status: 'in_progress',
    selectedParts: [7],
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    totalQuestions: 1,
    questions: [{ questionId: 'q147', part: 7, position: 0 }],
    answers: [],
    serverNow: new Date().toISOString(),
    remainingSeconds: null,
  });
  mockGetPart.mockResolvedValue(makePart7Payload());

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    const sep = dom.container.querySelector('[role="separator"]');
    expect(sep).toBeTruthy();
    expect(sep!.getAttribute('aria-valuenow')).toBe('55');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('clicking Chưa trả lời in SubmitDialog opens QuestionDrawer pre-filtered to unanswered', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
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

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    await click(button(dom.container, 'Nộp bài'));
    const unansweredReviewBtn = dom.container.querySelector<HTMLButtonElement>(
      'dl button[aria-label="Xem các câu chưa trả lời"]',
    );
    expect(unansweredReviewBtn).toBeTruthy();

    await click(unansweredReviewBtn!);
    const activeFilter = Array.from(
      dom.container.querySelectorAll<HTMLButtonElement>('dialog button[aria-pressed="true"]'),
    ).find((b) => b.textContent?.includes('Chưa làm'));
    expect(activeFilter).toBeTruthy();

    // Closing and reopening normally must reset the filter
    await click(dom.container.querySelector<HTMLButtonElement>('dialog button[aria-label="Đóng bảng câu hỏi"]')!);
    await click(dom.container.querySelector<HTMLButtonElement>('[aria-label="Mở danh sách câu hỏi"]')!);
    expect(dom.container.querySelector('dialog button[aria-pressed="true"]')).toBeNull();
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('does not delete annotations when pressing X in Practice mode and renders Notes drawer without squishing layout', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mockListAnnotations.mockResolvedValue([
    {
      id: 'ann-1',
      testId: 't1',
      questionId: 'q101',
      passageId: null,
      documentIndex: null,
      startOffset: 0,
      endOffset: 3,
      quote: 'The',
      annotationType: 'highlight',
      color: '#FDE68A',
      strokeWidth: 2,
      geometry: null,
      textContent: null,
      comment: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);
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

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }));
    });
    expect(mockDeleteAnnotation).not.toHaveBeenCalled();

    const notesBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Ghi chú',
    );
    expect(notesBtn).toBeTruthy();
    await click(notesBtn!);

    expect(dom.container.querySelector('aside[aria-label="Sổ tay bài thi"]')).toBeTruthy();
    expect(dom.container.innerHTML).not.toContain('lg:pr-[390px]');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});
