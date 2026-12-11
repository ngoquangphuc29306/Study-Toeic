// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { getGameCatalogEntry } from '../config/gameCatalog';
import { GameSetupModal } from './GameSetupModal';

const mockPush = vi.fn();
const mockStartSolo = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('../services/gameSessionService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/gameSessionService')>();
  return {
    ...actual,
    startGameSolo: (...args: unknown[]) => mockStartSolo(...args),
  };
});

describe('GameSetupModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStartSolo.mockResolvedValue('22222222-2222-4222-8222-222222222222');
  });

  it('renders 2x2 length grid with primary rose option and starts solo session on click', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const grammar = getGameCatalogEntry('grammar');
    const dom = await mount(<GameSetupModal game={grammar} onClose={vi.fn()} />);
    try {
      expect(dom.container.textContent).toContain('Tự luyện · Ngữ pháp');
      expect(dom.container.textContent).toContain('10');
      expect(dom.container.textContent).toContain('câu · ~2 phút');
      expect(dom.container.textContent).toContain('40');
      expect(dom.container.textContent).toContain('câu · ~9 phút');

      const lengthButtons = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Chọn độ dài ván"] button'),
      );
      expect(lengthButtons).toHaveLength(4);
      expect(lengthButtons[0]!.className).toContain('bg-accent');

      await click(lengthButtons[0]!);
      await act(async () => {
        await Promise.resolve();
      });

      expect(mockStartSolo).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'grammar',
          scope: { type: 'shared' },
          length: 10,
        }),
      );
      expect(mockPush).toHaveBeenCalledWith('/app/games/play/22222222-2222-4222-8222-222222222222');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('offers personal collections for collocations and explains eligible phrase cards', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const dom = await mount(
      <GameSetupModal game={getGameCatalogEntry('collocation')} onClose={vi.fn()} />,
    );
    try {
      expect(dom.container.querySelector('[role="tablist"]')?.textContent).toContain('Bộ từ của tôi');
      expect(dom.container.textContent).toContain('Từ đơn chưa tạo được câu điền cụm');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
