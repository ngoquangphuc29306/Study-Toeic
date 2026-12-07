// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { GameHistoryPage } from './GameHistoryPage';

const mockGetHistory = vi.fn();

vi.mock('../server/history', () => ({
  getGameHistory: (...args: unknown[]) => mockGetHistory(...args),
}));

describe('GameHistoryPage (Phase 16)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders saved game history with room rank, review link, and game filter', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockGetHistory.mockResolvedValue({
      total: 1,
      items: [
        {
          sessionId: '11111111-1111-4111-8111-111111111111',
          kind: 'quiz',
          mode: 'friends',
          length: 10,
          scope: { type: 'shared' },
          status: 'completed',
          score: 890,
          correct: 9,
          finishedAt: '2026-12-07T08:00:00Z',
          playerCount: 4,
          rank: 1,
        },
      ],
    });

    const dom = await mount(<GameHistoryPage />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Trắc nghiệm');
      expect(dom.container.textContent).toContain('Hạng #1/4');
      expect(dom.container.textContent).toContain('890 điểm');
      expect(dom.container.querySelector('a[href="/app/games/play/11111111-1111-4111-8111-111111111111"]')).not.toBeNull();

      // Clicking "Ngữ pháp" filter triggers a filtered history query
      const grammarBtn = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.trim() === 'Ngữ pháp')!;
      await click(grammarBtn);
      await act(async () => {
        await Promise.resolve();
      });
      expect(mockGetHistory).toHaveBeenLastCalledWith({
        kind: 'grammar',
        mode: null,
        limit: 20,
        offset: 0,
      });
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('shows empty state with Chơi ngay link when user has no history yet', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockGetHistory.mockResolvedValue({ total: 0, items: [] });

    const dom = await mount(<GameHistoryPage />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Chưa có ván chơi nào');
      expect(dom.container.querySelector('a[href="/app?tab=games"]')?.textContent).toContain('Sảnh Game');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
