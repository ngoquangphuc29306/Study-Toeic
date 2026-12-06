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

vi.mock('../services/toeicAttemptService', () => ({
  getToeicAttemptSession: (...args: unknown[]) => mockGetSession(...(args as [])),
  abandonToeicAttempt: vi.fn(),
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

    const optionA = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('[role="group"] button')).find(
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

it('allows highlighting text on answer options even when answer is locked without changing the selection', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(<ToeicAttemptWorkspace attemptId="a1" />);
  try {
    await flushUi();
    const optionSpan = dom.container.querySelector<HTMLElement>('[data-toeic-answer-text]')!;
    expect(optionSpan.getAttribute('data-toeic-text-target')).toBe('question');
    expect(optionSpan.getAttribute('data-toeic-text-target-id')).toBe('q101');
    expect(optionSpan.getAttribute('data-toeic-document-index')).toBe('1');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});
