// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { mount } from '../../synonym-practice/components/test-utils/dom';
import type { ToeicAttemptSession } from '../attemptContracts';
import { ToeicQuestionDrawer } from './ToeicQuestionDrawer';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  Element.prototype.scrollIntoView = vi.fn();
});

function makeSession(): ToeicAttemptSession {
  return {
    attemptId: 'a1',
    testId: 't1',
    mode: 'practice',
    status: 'in_progress',
    selectedParts: [5],
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    totalQuestions: 3,
    questions: [
      { questionId: 'q1', part: 5, position: 0 },
      { questionId: 'q2', part: 5, position: 1 },
      { questionId: 'q3', part: 5, position: 2 },
    ],
    answers: [],
    serverNow: new Date().toISOString(),
    remainingSeconds: null,
  };
}

it('applies initialFilter and highlights active filter pill', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicQuestionDrawer
      session={makeSession()}
      answers={{
        q1: { selectedAnswer: 'A', isFlagged: false },
        q2: { selectedAnswer: null, isFlagged: true },
        q3: { selectedAnswer: null, isFlagged: false },
      }}
      feedback={{}}
      reveal={false}
      currentIndex={0}
      initialFilter="unanswered"
      onSelect={vi.fn()}
      onClose={vi.fn()}
    >
      <button type="button">Nộp bài</button>
    </ToeicQuestionDrawer>,
  );
  try {
    const questionButtons = Array.from(
      dom.container.querySelectorAll<HTMLButtonElement>('section button'),
    );
    expect(questionButtons).toHaveLength(2);
    expect(questionButtons.map((b) => b.textContent?.trim())).toEqual(['2', '3']);

    const unansweredPill = Array.from(
      dom.container.querySelectorAll<HTMLButtonElement>('button[aria-pressed="true"]'),
    ).find((b) => b.textContent?.includes('Chưa làm'));
    expect(unansweredPill).toBeTruthy();
    expect(unansweredPill!.className).toContain('bg-pink-600');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('renders 40px touch targets and keeps footer actions outside the scrollable list', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicQuestionDrawer
      session={makeSession()}
      answers={{}}
      feedback={{}}
      reveal={false}
      currentIndex={0}
      onSelect={vi.fn()}
      onClose={vi.fn()}
    >
      <button type="button" data-footer-submit>Nộp bài</button>
    </ToeicQuestionDrawer>,
  );
  try {
    const tile = dom.container.querySelector<HTMLButtonElement>('section button')!;
    expect(tile.className).toContain('h-10');
    expect(tile.className).toContain('w-10');

    const footer = dom.container.querySelector('[data-toeic-drawer-footer]');
    expect(footer).toBeTruthy();
    expect(footer!.querySelector('[data-footer-submit]')).toBeTruthy();
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});
