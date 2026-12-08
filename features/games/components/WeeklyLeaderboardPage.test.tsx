// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { WeeklyLeaderboardPage } from './WeeklyLeaderboardPage';

const mockGetBoard = vi.fn();
const mockSignAvatarUrls = vi.fn();

vi.mock('../server/leaderboard', () => ({
  getWeeklyLeaderboard: (...args: unknown[]) => mockGetBoard(...args),
}));

vi.mock('../server/avatarUrls', () => ({
  invalidateAvatarUrls: vi.fn(),
  signAvatarUrls: (...args: unknown[]) => mockSignAvatarUrls(...args),
}));

describe('WeeklyLeaderboardPage (Phase 17)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSignAvatarUrls.mockResolvedValue({});
  });

  it('renders podium, ranked table, pinned user row, and supports All Games vs Per-Game filter', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockGetBoard.mockResolvedValue({
      kind: null,
      weekStart: '2026-12-06T17:00:00Z',
      weekEnd: '2026-12-13T17:00:00Z',
      totalPlayers: 3,
      topThree: [
        { userId: 'u1', rank: 1, displayName: 'An', totalScore: 1200, gamesPlayed: 4, totalCorrect: 36, isMe: false },
        { userId: 'u2', rank: 2, displayName: 'Bình', totalScore: 1050, gamesPlayed: 3, totalCorrect: 28, isMe: true },
        { userId: 'u3', rank: 2, displayName: 'Chi', totalScore: 1050, gamesPlayed: 3, totalCorrect: 27, isMe: false },
      ],
      rows: [
        { userId: 'u1', rank: 1, displayName: 'An', totalScore: 1200, gamesPlayed: 4, totalCorrect: 36, isMe: false },
        { userId: 'u2', rank: 2, displayName: 'Bình', totalScore: 1050, gamesPlayed: 3, totalCorrect: 28, isMe: true },
        { userId: 'u3', rank: 2, displayName: 'Chi', totalScore: 1050, gamesPlayed: 3, totalCorrect: 27, isMe: false },
      ],
      me: {
        userId: 'u2',
        rank: 2,
        displayName: 'Bình',
        totalScore: 1050,
        gamesPlayed: 3,
        totalCorrect: 28,
        gapToNextRank: 150,
      },
    });

    const dom = await mount(<WeeklyLeaderboardPage />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Bảng xếp hạng tuần');
      expect(dom.container.textContent).toContain('Tất cả game');
      expect(dom.container.querySelector('[data-leaderboard-me="true"]')?.textContent).toContain('150 điểm');
      expect(dom.container.textContent).toContain('An');
      expect(dom.container.textContent).toContain('Bình (Bạn)');

      // Switch to specific game filter ("Word Blast")
      const blastFilter = dom.container.querySelector<HTMLButtonElement>('[data-filter-kind="blast"]')!;
      await click(blastFilter);
      await act(async () => {
        await Promise.resolve();
      });
      expect(mockGetBoard).toHaveBeenLastCalledWith({
        kind: 'blast',
        limit: 20,
        offset: 0,
      });

      // Switch back to "Tất cả game"
      const allFilter = dom.container.querySelector<HTMLButtonElement>('[data-filter-kind="all"]')!;
      await click(allFilter);
      await act(async () => {
        await Promise.resolve();
      });
      expect(mockGetBoard).toHaveBeenLastCalledWith({
        kind: null,
        limit: 20,
        offset: 0,
      });
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('renders a signed avatar image when available, and falls back to initials on load error or missing avatar', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockGetBoard.mockResolvedValue({
      kind: null,
      weekStart: '2026-12-06T17:00:00Z',
      weekEnd: '2026-12-13T17:00:00Z',
      totalPlayers: 2,
      topThree: [
        { userId: 'u1', rank: 1, displayName: 'An', avatarPath: 'u1/avatar.png', totalScore: 1200, gamesPlayed: 4, totalCorrect: 36, isMe: false },
      ],
      rows: [
        { userId: 'u1', rank: 1, displayName: 'An', avatarPath: 'u1/avatar.png', totalScore: 1200, gamesPlayed: 4, totalCorrect: 36, isMe: false },
        { userId: 'u2', rank: 2, displayName: 'Bình', avatarPath: null, totalScore: 900, gamesPlayed: 2, totalCorrect: 18, isMe: false },
      ],
      me: null,
    });
    mockSignAvatarUrls.mockResolvedValue({ 'u1/avatar.png': 'https://signed.example.com/u1.png' });

    const dom = await mount(<WeeklyLeaderboardPage />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      const avatarImg = dom.container.querySelector<HTMLImageElement>('img[alt="An"]');
      expect(avatarImg?.src).toBe('https://signed.example.com/u1.png');

      // No avatarPath at all -> initials fallback, no <img>.
      expect(dom.container.querySelector('img[alt="Bình"]')).toBeNull();
      expect(dom.container.textContent).toContain('BÌ'); // getInitials('Bình')

      // An image error whose renewal also fails keeps the initials fallback.
      mockSignAvatarUrls.mockResolvedValueOnce({});
      await act(async () => {
        avatarImg!.dispatchEvent(new Event('error'));
      });
      expect(dom.container.querySelector('img[alt="An"]')).toBeNull();
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
