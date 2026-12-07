// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { GameShell } from './GameShell';

const mockPush = vi.fn();
const mockGetState = vi.fn();
const mockSubmit = vi.fn();
const mockStartSolo = vi.fn();
const mockLeave = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('../services/gameSessionService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/gameSessionService')>();
  return {
    ...actual,
    getGameState: (...args: unknown[]) => mockGetState(...args),
    submitGameAnswer: (...args: unknown[]) => mockSubmit(...args),
    startGameSolo: (...args: unknown[]) => mockStartSolo(...args),
    leaveGameSession: (...args: unknown[]) => mockLeave(...args),
  };
});

const SESSION_ID = '22222222-2222-4222-8222-222222222222';
const NEXT_SESSION_ID = '33333333-3333-4333-8333-333333333333';

describe('GameShell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSubmit.mockResolvedValue({ round: 1, revision: 1, finalized: true });
    mockStartSolo.mockResolvedValue(NEXT_SESSION_ID);
    mockLeave.mockResolvedValue(undefined);
  });

  it('renders active round prompt/choices and submits selected option', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockGetState.mockResolvedValue({
      id: SESSION_ID,
      kind: 'grammar',
      mode: 'solo',
      scope: { type: 'shared' },
      length: 10,
      round: 1,
      serverTime: new Date().toISOString(),
      startsAt: new Date(Date.now() + 4_500).toISOString(),
      deadline: new Date(Date.now() + 19_500).toISOString(),
      finishedAt: null,
      left: false,
      current: {
        prompt: {
          stem: 'Please _____ the form.',
          options: ['completion', 'complete', 'completely', 'completed'],
        },
        submitted: false,
      },
      review: [],
      result: null,
    });

    const domPre = await mount(<GameShell sessionId={SESSION_ID} />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(domPre.container.querySelector('[data-pregame-countdown="true"]')).not.toBeNull();
      expect(domPre.container.textContent).toContain('Ngữ pháp');
    } finally {
      await domPre.unmount();
    }

    mockGetState.mockResolvedValue({
      id: SESSION_ID,
      kind: 'grammar',
      mode: 'solo',
      scope: { type: 'shared' },
      length: 10,
      round: 1,
      serverTime: new Date().toISOString(),
      deadline: new Date(Date.now() + 14_000).toISOString(),
      finishedAt: null,
      left: false,
      current: {
        prompt: {
          stem: 'Please _____ the form.',
          options: ['completion', 'complete', 'completely', 'completed'],
        },
        submitted: false,
      },
      review: [],
      result: null,
    });

    const dom = await mount(<GameShell sessionId={SESSION_ID} />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Câu 1/10');
      expect(dom.container.textContent).toContain('Please');
      expect(dom.container.textContent).toContain('the form.');

      const optionBtns = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Chọn từ điền vào chỗ trống"] button'),
      );
      expect(optionBtns).toHaveLength(4);
      await click(optionBtns[1]!);
      await act(async () => {
        await Promise.resolve();
      });

      expect(mockSubmit).toHaveBeenCalledWith({
        sessionId: SESSION_ID,
        round: 1,
        answer: 1,
        revision: 1,
      });
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('renders finished results screen with review breakdown and starts a fresh session on Chơi ván mới', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const testId = '44444444-4444-4444-8444-444444444444';
    mockGetState.mockResolvedValue({
      id: SESSION_ID,
      kind: 'grammar',
      mode: 'solo',
      scope: { type: 'test', testId },
      length: 2,
      round: 2,
      serverTime: new Date().toISOString(),
      deadline: null,
      finishedAt: new Date().toISOString(),
      left: false,
      current: null,
      review: [
        {
          round: 1,
          accuracy: 1,
          points: 95,
          prompt: { stem: 'Q1', options: ['a', 'b', 'c', 'd'] },
          answerKey: 1,
          answer: 1,
          explanation: 'Good job',
        },
        {
          round: 2,
          accuracy: 0,
          points: 0,
          prompt: { stem: 'Q2', options: ['x', 'y', 'z', 'w'] },
          answerKey: 2,
          answer: 0,
          explanation: 'Needs z',
        },
      ],
      result: { status: 'completed', score: 95, correct: 1 },
    });

    const dom = await mount(<GameShell sessionId={SESSION_ID} />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Hoàn thành ván chơi!');
      expect(dom.container.textContent).toContain('95');
      expect(dom.container.textContent).toContain('1/2');
      expect(dom.container.textContent).toContain('Needs z');

      const replayBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Chơi ván mới'),
      )!;
      await click(replayBtn);
      await act(async () => {
        await Promise.resolve();
      });

      expect(mockStartSolo).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'grammar',
          length: 2,
          scope: { type: 'test', testId },
        }),
      );
      expect(mockPush).toHaveBeenCalledWith(`/app/games/play/${NEXT_SESSION_ID}`);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('resets per-session UI (drill, replay button) when reused for a second session without unmounting', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const SECOND_NEXT_SESSION_ID = '55555555-5555-4555-8555-555555555555';

    const sessionAState = {
      id: SESSION_ID,
      kind: 'grammar',
      mode: 'solo',
      scope: { type: 'shared' },
      length: 2,
      round: 2,
      serverTime: new Date().toISOString(),
      deadline: null,
      finishedAt: new Date().toISOString(),
      left: false,
      current: null,
      review: [
        {
          round: 1,
          accuracy: 0,
          points: 0,
          prompt: { stem: 'Q1', options: ['a', 'b', 'c', 'd'] },
          answerKey: 1,
          answer: 0,
          explanation: null,
        },
      ],
      result: { status: 'completed', score: 0, correct: 0 },
    };
    const sessionBState = {
      id: NEXT_SESSION_ID,
      kind: 'grammar',
      mode: 'solo',
      scope: { type: 'shared' },
      length: 1,
      round: 1,
      serverTime: new Date().toISOString(),
      deadline: null,
      finishedAt: new Date().toISOString(),
      left: false,
      current: null,
      review: [
        {
          round: 1,
          accuracy: 1,
          points: 100,
          prompt: { stem: 'Q1', options: ['a', 'b', 'c', 'd'] },
          answerKey: 0,
          answer: 0,
          explanation: null,
        },
      ],
      result: { status: 'completed', score: 100, correct: 1 },
    };
    mockGetState.mockImplementation(async (id: string) => (id === SESSION_ID ? sessionAState : sessionBState));
    mockStartSolo.mockResolvedValueOnce(NEXT_SESSION_ID).mockResolvedValueOnce(SECOND_NEXT_SESSION_ID);

    const dom = await mount(<GameShell sessionId={SESSION_ID} />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      // Open the wrong-answer drill on session A.
      const drillToggle = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Ôn lại'),
      )!;
      await click(drillToggle);
      expect(dom.container.querySelector('[aria-label="Ôn lại câu sai không tính điểm"]')).not.toBeNull();

      // Play again -> navigates to session B without unmounting GameShell.
      const replayBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Chơi ván mới'),
      )!;
      await click(replayBtn);
      await act(async () => {
        await Promise.resolve();
      });
      expect(mockPush).toHaveBeenCalledWith(`/app/games/play/${NEXT_SESSION_ID}`);

      // Simulate the Next.js route re-render that reuses this component with the new session id.
      await dom.render(<GameShell sessionId={NEXT_SESSION_ID} />);
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      // Session B has no wrong rounds, so the drill button must not exist, and
      // nothing from session A's open drill should auto-render.
      expect(dom.container.textContent).not.toContain('Ôn tập câu sai');
      expect(dom.container.querySelector('[aria-label="Ôn lại câu sai không tính điểm"]')).toBeNull();

      // "Chơi ván mới" must still be enabled (not stuck from the first use).
      const replayBtn2 = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Chơi ván mới'),
      )!;
      expect(replayBtn2.disabled).toBe(false);
      await click(replayBtn2);
      await act(async () => {
        await Promise.resolve();
      });
      expect(mockPush).toHaveBeenCalledWith(`/app/games/play/${SECOND_NEXT_SESSION_ID}`);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
