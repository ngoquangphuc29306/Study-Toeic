// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { GameContentError } from '../content/contributions';
import { GameModerationPage } from './GameModerationPage';

const mockListQueue = vi.fn();
const mockModerate = vi.fn();

vi.mock('../content/contributions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../content/contributions')>();
  return {
    ...actual,
    listGameModerationQueue: (...args: unknown[]) => mockListQueue(...args),
    moderateGameContent: (...args: unknown[]) => mockModerate(...args),
  };
});

const ITEM_ID = '22222222-2222-4222-8222-222222222222';

describe('GameModerationPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockModerate.mockResolvedValue(undefined);
  });

  it('shows clear forbidden state for non-moderator users', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockListQueue.mockRejectedValue(
      new GameContentError('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.'),
    );

    const dom = await mount(<GameModerationPage />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('Bạn chưa có quyền kiểm duyệt kho Game');
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('renders pending items with reports and executes approve action', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockListQueue.mockResolvedValue([
      {
        itemId: ITEM_ID,
        version: 3,
        kind: 'vocabulary',
        state: 'pending',
        payload: { word: 'shipment', meaning: 'lô hàng', partOfSpeech: 'noun' },
        sourceCount: 2,
        reports: ['Kiểm tra lại nghĩa'],
      },
    ]);

    const dom = await mount(<GameModerationPage />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('shipment');
      expect(dom.container.textContent).toContain('lô hàng');
      expect(dom.container.textContent).toContain('Kiểm tra lại nghĩa');

      const approveBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (btn) => btn.textContent?.trim() === 'Duyệt',
      )!;
      await click(approveBtn);
      await act(async () => {
        await Promise.resolve();
      });

      expect(mockModerate).toHaveBeenCalledWith({
        itemId: ITEM_ID,
        version: 3,
        action: 'approve',
        payload: null,
        targetId: null,
      });
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

});
