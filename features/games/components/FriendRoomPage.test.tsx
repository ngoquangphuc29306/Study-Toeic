// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { FriendRoomPage } from './FriendRoomPage';
import { GameNavigationGuard, type GameLeave } from '../hooks/useGameNavigationGuard';

const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockJoinRoom = vi.fn();
const mockUpdateSettings = vi.fn();
const mockToggleReady = vi.fn();
const mockGetLobby = vi.fn();
const mockLeaveLobby = vi.fn();
const mockStartNow = vi.fn();
const mockSendMsg = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

vi.mock('../server/rooms', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../server/rooms')>();
  return {
    ...actual,
    joinFriendRoom: (...args: unknown[]) => mockJoinRoom(...args),
    updateFriendRoomSettings: (...args: unknown[]) => mockUpdateSettings(...args),
    toggleLobbyReady: (...args: unknown[]) => mockToggleReady(...args),
  };
});

vi.mock('../server/matchmaking', () => ({
  getLobbyState: (...args: unknown[]) => mockGetLobby(...args),
  leaveLobby: (...args: unknown[]) => mockLeaveLobby(...args),
  startLobbyNow: (...args: unknown[]) => mockStartNow(...args),
  sendLobbyMessage: (...args: unknown[]) => mockSendMsg(...args),
}));

vi.mock('qrcode', () => ({
  toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,AAAA'),
}));

vi.mock('../server/avatarUrls', () => ({
  invalidateAvatarUrls: vi.fn(),
  signAvatarUrls: vi.fn().mockResolvedValue({}),
}));

describe('FriendRoomPage (Phase 14)', () => {
  it('leaves a friend room whose join finishes after navbar exit was requested', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    let resolveJoin!: (value: unknown) => void;
    mockJoinRoom.mockReturnValue(new Promise(resolve => { resolveJoin = resolve; }));
    const guard = { current: null as GameLeave };
    const dom = await mount(<GameNavigationGuard.Provider value={guard}><FriendRoomPage code="ABC123" /></GameNavigationGuard.Provider>);
    try {
      expect(guard.current).toBeTypeOf('function');
      const leave = guard.current!();
      expect(mockLeaveLobby).not.toHaveBeenCalled();
      await act(async () => { resolveJoin({ id: 'late-room', status: 'started', sessionId: 'late-session', members: [] }); await leave; });
      expect(mockLeaveLobby).toHaveBeenCalledWith('late-room');
      expect(mockReplace).not.toHaveBeenCalled();
    } finally { await dom.unmount(); vi.unstubAllGlobals(); }
  });
  beforeEach(() => {
    vi.clearAllMocks();
    mockLeaveLobby.mockResolvedValue(undefined);
  });

  it('renders room roster, host controls, 6-char invite code & QR (Ảnh 5)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockJoinRoom.mockResolvedValue({
      id: 'room-1',
      mode: 'friends',
      code: 'Q4TZ7Y',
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
          displayName: 'Phúc Ngô',
          ready: true,
          isHost: true,
          isMe: true,
          joinedAt: new Date().toISOString(),
        },
      ],
      messages: [],
    });
    mockUpdateSettings.mockResolvedValue({
      id: 'room-1',
      mode: 'friends',
      code: 'Q4TZ7Y',
      kind: 'grammar',
      length: 20,
      hostId: 'u1',
      status: 'waiting',
      version: 2,
      countdownEndsAt: null,
      sessionId: null,
      serverTime: new Date().toISOString(),
      members: [
        {
          userId: 'u1',
          displayName: 'Phúc Ngô',
          ready: true,
          isHost: true,
          isMe: true,
          joinedAt: new Date().toISOString(),
        },
      ],
      messages: [],
    });

    const dom = await mount(<FriendRoomPage code="Q4TZ7Y" />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Chờ bạn vào');
      expect(dom.container.textContent).toContain('1/8 người');
      expect(dom.container.textContent).toContain('chủ phòng');
      expect(dom.container.querySelector('[data-room-code="true"]')?.textContent).toBe(
        'Q 4 T Z 7 Y',
      );

      // Host changes length to 20 -> calls updateFriendRoomSettings
      const len20Btn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim() === '20',
      )!;
      await click(len20Btn);
      expect(mockUpdateSettings).toHaveBeenCalledWith('room-1', 'grammar', 20);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('shows polite error when room link is expired or closed (Plan 14.3)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockJoinRoom.mockRejectedValue(new Error('Phòng không tồn tại hoặc đã đóng.'));

    const dom = await mount(<FriendRoomPage code="CLOSED" />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Không thể tham gia phòng');
      expect(dom.container.textContent).toContain('Phòng không tồn tại hoặc đã đóng.');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
