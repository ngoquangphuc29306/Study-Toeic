// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { button, click, mount } from '../../synonym-practice/components/test-utils/dom';
import { getGameCatalogEntry } from '../config/gameCatalog';
import { GameSetupModal } from './GameSetupModal';

const mockPush = vi.fn();
const mockStartSolo = vi.fn();
const mockListTests = vi.fn();

vi.mock('@/features/toeic-tests/services/toeicTestReadService', () => ({
  listPublishedToeicTests: (...args: unknown[]) => mockListTests(...args),
}));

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

  it('orders ETS tests by newest year then natural test number and selects the first test', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const tests = Object.freeze([
      { id: 'old-10', year: 2024, name: 'Test 10' },
      { id: 'new-10', year: 2026, name: 'Test 10' },
      { id: 'new-2', year: 2026, name: 'Test 2' },
      { id: 'old-2', year: 2024, name: 'Test 2' },
      { id: 'new-1', year: 2026, name: 'Test 1' },
      { id: 'old-1', year: 2024, name: 'Test 1' },
    ]);
    mockListTests.mockResolvedValue(tests);
    const dom = await mount(<GameSetupModal game={getGameCatalogEntry('grammar')} onClose={vi.fn()} />);
    try {
      await click(button(dom.container, 'Theo đề ETS'));
      await vi.waitFor(async () => {
        await act(async () => { await Promise.resolve(); });
        expect(dom.container.querySelector('select')).not.toBeNull();
      });
      const select = dom.container.querySelector('select')!;
      expect([...select.options].map(option => option.textContent)).toEqual([
        '2026 · Test 1', '2026 · Test 2', '2026 · Test 10',
        '2024 · Test 1', '2024 · Test 2', '2024 · Test 10',
      ]);
      expect(select.value).toBe('new-1');
      await click(dom.container.querySelector<HTMLButtonElement>('[aria-label="Chọn độ dài ván"] button')!);
      expect(mockStartSolo).toHaveBeenCalledWith(expect.objectContaining({ scope: { type: 'test', testId: 'new-1' } }));
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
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
