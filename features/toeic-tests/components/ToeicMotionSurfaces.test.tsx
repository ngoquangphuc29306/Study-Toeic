// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import type { ToeicAttemptSession } from '../attemptContracts';
import { ToeicQuestionDrawer } from './ToeicQuestionDrawer';
import { ToeicSubmitDialog } from './ToeicSubmitDialog';
import { ToeicAbandonDialog } from './ToeicAbandonDialog';
import { ToeicPracticeDictionary } from './ToeicPracticeDictionary';
import { lookupToeicTerm } from '../services/toeicToolService';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('../services/toeicToolService', () => ({ lookupToeicTerm: vi.fn() }));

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
    totalQuestions: 2,
    questions: [
      { questionId: 'q1', part: 5, position: 0 },
      { questionId: 'q2', part: 5, position: 1 },
    ],
    answers: [],
    serverNow: new Date().toISOString(),
    remainingSeconds: null,
  };
}

it('applies drawer motion class and renders polite empty state when filter matches 0 questions', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicQuestionDrawer
      session={makeSession()}
      answers={{}}
      feedback={{}}
      reveal={false}
      currentIndex={0}
      initialFilter="flagged"
      onSelect={vi.fn()}
      onClose={vi.fn()}
    >
      <button type="button">Nộp bài</button>
    </ToeicQuestionDrawer>,
  );
  try {
    const dialog = dom.container.querySelector('dialog')!;
    expect(dialog.className).toContain('toeic-drawer-right');
    expect(dialog.textContent).toContain('Không có câu hỏi nào khớp bộ lọc.');

    const resetBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Xem tất cả',
    )!;
    expect(resetBtn).toBeTruthy();
    await click(resetBtn);
    expect(dialog.querySelectorAll('section button')).toHaveLength(2);
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('applies modal scale-in and backdrop fade classes to SubmitDialog and AbandonDialog', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <>
      <ToeicSubmitDialog
        open={true}
        answered={1}
        unanswered={1}
        flagged={0}
        remainingLabel="10:00"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />
      <ToeicAbandonDialog open={true} onCancel={vi.fn()} onConfirm={vi.fn()} />
    </>,
  );
  try {
    expect(dom.container.querySelectorAll('.toeic-backdrop')).toHaveLength(2);
    expect(dom.container.querySelectorAll('.toeic-modal-panel')).toHaveLength(2);
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('sets origin-aware transformOrigin on LookupPopup based on above/below placement', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.useFakeTimers();
  vi.mocked(lookupToeicTerm).mockResolvedValue({
    term: 'contract',
    phonetic: null,
    partOfSpeech: 'noun',
    definitions: ['hợp đồng'],
    examples: [],
  });
  const dom = await mount(
    <>
      <div data-toeic-lookup-content>
        <p>contract</p>
      </div>
      <ToeicPracticeDictionary enabledForSelection testId="test" />
    </>,
  );
  try {
    const p = dom.container.querySelector('p')!;
    const range = document.createRange();
    range.selectNodeContents(p);
    Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
      value: () => new DOMRect(40, 40, 90, 20),
      configurable: true,
    });
    window.getSelection()?.removeAllRanges();
    window.getSelection()!.addRange(range);
    p.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    const popup = document.querySelector<HTMLElement>('[data-toeic-lookup-popup]')!;
    expect(popup).toBeTruthy();
    expect(popup.className).toContain('toeic-popover');
    expect(['top left', 'left top']).toContain(popup.style.transformOrigin);

    // Trigger resize near bottom edge so popup flips above the selection
    Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
      value: () => new DOMRect(40, window.innerHeight - 10, 90, 20),
      configurable: true,
    });
    await act(async () => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(['bottom left', 'left bottom']).toContain(popup.style.transformOrigin);
  } finally {
    await dom.unmount();
    window.getSelection()?.removeAllRanges();
    Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
