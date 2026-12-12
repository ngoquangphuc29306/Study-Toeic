// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { QuickMatchPage } from './QuickMatchPage';
import { GameNavigationGuard, type GameLeave } from '../hooks/useGameNavigationGuard';

const mockPush = vi.fn();
const mockReplace = vi.fn();
// App Router keeps its router identity across renders. A fresh object here
// recreates applyLobby and repeatedly re-runs the join effect.
const mockRouter = { push: mockPush, replace: mockReplace };
const mockJoinQuick = vi.fn();
const mockGetLobby = vi.fn();
const mockLeaveLobby = vi.fn();
const mockStartNow = vi.fn();
const mockSendMsg = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}));

vi.mock('../server/matchmaking', () => ({
  joinQuickMatch: (...args: unknown[]) => mockJoinQuick(...args),
  getLobbyState: (...args: unknown[]) => mockGetLobby(...args),
  leaveLobby: (...args: unknown[]) => mockLeaveLobby(...args),
  startLobbyNow: (...args: unknown[]) => mockStartNow(...args),
  sendLobbyMessage: (...args: unknown[]) => mockSendMsg(...args),
}));

vi.mock('../services/gameSessionService', () => ({
  startGameSolo: vi.fn(),
}));

vi.mock('../server/avatarUrls', () => ({
  invalidateAvatarUrls: vi.fn(),
  signAvatarUrls: vi.fn().mockResolvedValue({}),
}));

describe('QuickMatchPage (Phase 13)', () => {
  it('settles an in-flight join and leaves before navbar navigation, without entering its session', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    let resolveJoin!: (value: unknown) => void;
    mockJoinQuick.mockReturnValue(new Promise(resolve => { resolveJoin = resolve; }));
    const guard = { current: null as GameLeave };
    const dom = await mount(<GameNavigationGuard.Provider value={guard}><QuickMatchPage kind="grammar" length={10} /></GameNavigationGuard.Provider>);
    try {
      const leave = guard.current!();
      expect(mockLeaveLobby).not.toHaveBeenCalled();
      await act(async () => { resolveJoin({ id: 'pending-lobby', status: 'started', sessionId: 'pending-session', members: [] }); await leave; });
      expect(mockLeaveLobby).toHaveBeenCalledWith('pending-lobby');
      expect(mockReplace).not.toHaveBeenCalled();
    } finally { await dom.unmount(); vi.unstubAllGlobals(); }
  });
  beforeEach(() => {
    vi.clearAllMocks();
    mockLeaveLobby.mockResolvedValue(undefined);
  });

  it('renders searching view (Ảnh 2) for 1 player and cancels cleanly', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockJoinQuick.mockResolvedValue({
      id: 'lobby-1',
      mode: 'quick',
      code: null,
      kind: 'grammar',
      length: 10,
      hostId: 'u1',
      status: 'waiting',
      version: 1,
      countdownEndsAt: null,
      sessionId: null,
      serverTime: new Date().toISOString(),
      members: [
        {
          userId: 'u1',
          displayName: 'Phúc',
          ready: true,
          isHost: true,
          isMe: true,
          joinedAt: new Date().toISOString(),
        },
      ],
      messages: [],
    });

    const dom = await mount(<QuickMatchPage kind="grammar" length={10} />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Đang tìm bạn chơi...');
      expect(dom.container.textContent).toContain('So tài Ngữ pháp (10 câu)');
      expect(mockJoinQuick).toHaveBeenCalledTimes(1);

      const cancelBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.includes('Huỷ'),
      )!;
      await click(cancelBtn);
      expect(mockLeaveLobby).toHaveBeenCalledWith('lobby-1');
      expect(mockPush).toHaveBeenCalledWith('/app/games');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('renders 8-slot matched countdown view + quick chat (Ảnh 3) when 2+ players join', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockJoinQuick.mockResolvedValue({
      id: 'lobby-2',
      mode: 'quick',
      code: null,
      kind: 'grammar',
      length: 10,
      hostId: 'u1',
      status: 'countdown',
      version: 2,
      countdownEndsAt: new Date(Date.now() + 9_000).toISOString(),
      sessionId: null,
      serverTime: new Date().toISOString(),
      members: [
        {
          userId: 'u1',
          displayName: 'Phúc',
          ready: true,
          isHost: true,
          isMe: true,
          joinedAt: new Date().toISOString(),
        },
        {
          userId: 'u2',
          displayName: 'Nguyễn Trúc',
          ready: true,
          isHost: false,
          isMe: false,
          joinedAt: new Date().toISOString(),
        },
      ],
      messages: [],
    });

    const dom = await mount(<QuickMatchPage kind="grammar" length={10} />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Đã có 2 người');
      expect(dom.container.textContent).toContain('Chat sảnh chờ');
      expect(dom.container.textContent).toContain('Bắt đầu ngay');
      expect(dom.container.textContent).toContain('Chào cả nhà!');
      expect(mockJoinQuick).toHaveBeenCalledTimes(1);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
