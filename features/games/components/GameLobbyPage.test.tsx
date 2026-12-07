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

  it('unlocks all 8 games so Matching, Sentence, and Dictation open their setup modals', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const dom = await mount(<GameLobbyPage />);
    try {
      const cards = Array.from(
        dom.container.querySelectorAll('section[aria-label="Danh sách 8 trò chơi TOEIC"] article'),
      );
      expect(cards).toHaveLength(8);
      for (const title of ['Nối từ', 'Xây câu', 'Nghe chép']) {
        const card = cards.find((c) => c.textContent?.includes(title))!;
        const soloBtn = Array.from(card.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
          b.textContent?.includes('Tự luyện'),
        )!;
        expect(soloBtn).toBeDefined();
      }

      const dictationCard = cards.find((c) => c.textContent?.includes('Nghe chép'))!;
      const dictationBtn = Array.from(
        dictationCard.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.includes('Tự luyện'))!;
      await click(dictationBtn);
      expect(dom.container.querySelector('[role="dialog"]')?.textContent).toContain(
        'Tự luyện · Nghe chép',
      );
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
