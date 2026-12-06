// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { button, click, mount } from '../../synonym-practice/components/test-utils/dom';
import type { ToeicAttemptSession } from '../attemptContracts';
import type { ToeicTestPartPayload } from '../readContracts';
import { ToeicAttemptWorkspace } from './ToeicAttemptWorkspace';

const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

const mockGetSession = vi.fn<() => Promise<ToeicAttemptSession>>();
const mockSaveAnswers = vi.fn();
const mockGetPart = vi.fn<(testId: string, part: number) => Promise<ToeicTestPartPayload>>();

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
  createToeicAnnotatorAnnotation: vi.fn(),
  deleteToeicAnnotation: vi.fn(),
  lookupToeicTerm: vi.fn(),
  listToeicNotes: vi.fn().mockResolvedValue([]),
  upsertToeicNote: vi.fn(),
  deleteToeicNote: vi.fn(),
}));

vi.mock('../services/toeicMediaClient', () => ({
  createBrowserToeicMediaClient: () => ({ get: vi.fn(), clear: vi.fn() }),
}));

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
        content: { documents: [{ type: 'email', title: null, body: 'Hello team, the meeting is moved to Friday.' }] },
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
      {
        id: 'q148',
        passageId: 'p1',
        part: 7,
        section: 'reading',
        questionNumber: 148,
        questionText: 'When is the meeting?',
        options: { A: 'Monday', B: 'Wednesday', C: 'Friday', D: 'Sunday' },
        audioPath: null,
        imagePath: null,
        position: 148,
      },
    ],
  };
}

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
});

it('renders per-question Flag buttons for grouped Part 7 questions and flags only the clicked question', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mockGetSession.mockResolvedValue({
    attemptId: 'a1',
    testId: 't1',
    mode: 'practice',
    status: 'in_progress',
    selectedParts: [7],
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    totalQuestions: 2,
    questions: [
      { questionId: 'q147', part: 7, position: 0 },
      { questionId: 'q148', part: 7, position: 1 },
    ],
    answers: [],
    serverNow: new Date().toISOString(),
    remainingSeconds: null,
  });
  mockGetPart.mockResolvedValue(makePart7Payload());

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    const flag147 = dom.container.querySelector<HTMLButtonElement>('[aria-label="Đánh dấu câu 147"]');
    const flag148 = dom.container.querySelector<HTMLButtonElement>('[aria-label="Đánh dấu câu 148"]');
    expect(flag147).toBeTruthy();
    expect(flag148).toBeTruthy();
    expect(flag147!.getAttribute('aria-pressed')).toBe('false');
    expect(flag148!.getAttribute('aria-pressed')).toBe('false');

    await click(flag148!);
    expect(dom.container.querySelector('[aria-label="Bỏ đánh dấu câu 148"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(dom.container.querySelector('[aria-label="Đánh dấu câu 147"]')?.getAttribute('aria-pressed')).toBe('false');

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 750));
    });
    expect(mockSaveAnswers).toHaveBeenCalledTimes(1);
    const savedPayload = mockSaveAnswers.mock.calls[0][0];
    expect(savedPayload.answers).toHaveLength(1);
    expect(savedPayload.answers[0].questionId).toBe('q148');
    expect(savedPayload.answers[0].isFlagged).toBe(true);
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('shows visible Nộp bài button and Part tabs in Practice mode when multiple parts are selected', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mockGetSession.mockResolvedValue({
    attemptId: 'a1',
    testId: 't1',
    mode: 'practice',
    status: 'in_progress',
    selectedParts: [5, 7],
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    totalQuestions: 3,
    questions: [
      { questionId: 'q101', part: 5, position: 0 },
      { questionId: 'q147', part: 7, position: 1 },
      { questionId: 'q148', part: 7, position: 2 },
    ],
    answers: [],
    serverNow: new Date().toISOString(),
    remainingSeconds: null,
  });
  mockGetPart.mockImplementation(async (_testId, part) =>
    part === 5 ? makePart5Payload() : makePart7Payload(),
  );

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    const submitBtn = button(dom.container, 'Nộp bài');
    expect(submitBtn).toBeTruthy();
    const partNav = dom.container.querySelector('[aria-label="Điều hướng Part"]');
    expect(partNav).toBeTruthy();
    expect(partNav!.textContent).toContain('Part 5');
    expect(partNav!.textContent).toContain('Part 7');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('hides Part tabs in Practice mode when only 1 part is selected', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mockGetSession.mockResolvedValue({
    attemptId: 'a1',
    testId: 't1',
    mode: 'practice',
    status: 'in_progress',
    selectedParts: [5],
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    totalQuestions: 1,
    questions: [{ questionId: 'q101', part: 5, position: 0 }],
    answers: [],
    serverNow: new Date().toISOString(),
    remainingSeconds: null,
  });
  mockGetPart.mockResolvedValue(makePart5Payload());

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    expect(button(dom.container, 'Nộp bài')).toBeTruthy();
    expect(dom.container.querySelector('[aria-label="Điều hướng Part"]')).toBeNull();
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('locks mutations and keeps Nộp bài enabled when exam timer reaches 00:00 even if refresh returns remainingSeconds: 1', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-06T10:00:00.000Z'));
  const deadlineAt = new Date('2026-12-06T10:00:02.000Z').toISOString();
  const baseSession: ToeicAttemptSession = {
    attemptId: 'a1',
    testId: 't1',
    mode: 'exam',
    status: 'in_progress',
    selectedParts: [5],
    startedAt: new Date('2026-12-06T09:00:00.000Z').toISOString(),
    deadlineAt,
    totalQuestions: 1,
    questions: [{ questionId: 'q101', part: 5, position: 0 }],
    answers: [],
    serverNow: new Date('2026-12-06T10:00:00.000Z').toISOString(),
    remainingSeconds: 2,
  };
  mockGetSession
    .mockResolvedValueOnce(baseSession)
    .mockResolvedValueOnce({ ...baseSession, remainingSeconds: 1 });
  mockGetPart.mockResolvedValue(makePart5Payload());

  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await act(async () => {
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(100);
    });
    const flagBefore = dom.container.querySelector<HTMLButtonElement>('[aria-label="Đánh dấu câu hỏi"]');
    expect(flagBefore?.disabled).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
      await Promise.resolve();
    });
    const flagAfter = dom.container.querySelector<HTMLButtonElement>('[aria-label="Đánh dấu câu hỏi"]');
    expect(flagAfter?.disabled).toBe(true);
    const submitBtn = button(dom.container, 'Nộp bài');
    expect(submitBtn.disabled).toBe(false);
    expect(mockGetSession).toHaveBeenCalledTimes(2);
  } finally {
    await dom.unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
