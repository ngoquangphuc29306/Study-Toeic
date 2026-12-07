// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { GameLobbyPage } from './GameLobbyPage';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe('GameLobbyPage', () => {
  it('renders all 8 TOEIC games and opens the 2x2 setup modal on Tự luyện click', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const dom = await mount(<GameLobbyPage />);
    try {
      const cards = dom.container.querySelectorAll('section[aria-label="Danh sách 8 trò chơi TOEIC"] article');
      expect(cards).toHaveLength(8);
      expect(dom.container.textContent).toContain('Ngữ pháp');
      expect(dom.container.textContent).toContain('Nghe chép');
      expect(dom.container.textContent).toContain('Word Blast');
      expect(dom.container.textContent).toContain('Xây câu');

      const soloBtn = Array.from(cards[0]!.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Tự luyện'),
      )!;
      await click(soloBtn);

      expect(dom.container.querySelector('[role="dialog"]')?.textContent).toContain('Tự luyện · Ngữ pháp');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('shows a coming-soon banner instead of the setup modal for games GameShell cannot render yet', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const dom = await mount(<GameLobbyPage />);
    try {
      const cards = dom.container.querySelectorAll('section[aria-label="Danh sách 8 trò chơi TOEIC"] article');
      const matchingCard = Array.from(cards).find((c) => c.textContent?.includes('Nối từ'))!;
      const soloBtn = Array.from(matchingCard.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Sắp mở'),
      )!;
      await click(soloBtn);

      expect(dom.container.querySelector('[role="dialog"]')).toBeNull();
      expect(dom.container.querySelector('[role="status"]')?.textContent).toContain('Nối từ');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
