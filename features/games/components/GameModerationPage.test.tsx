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

  it('blocks approving a collocation whose distractor is also a valid answer elsewhere in the queue', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const makeId = '33333333-3333-4333-8333-333333333333';
    const reachId = '44444444-4444-4444-8444-444444444444';
    mockListQueue.mockResolvedValue([
      {
        itemId: makeId,
        version: 1,
        kind: 'vocabulary',
        state: 'pending',
        payload: {
          word: 'make',
          meaning: 'làm',
          collocation: {
            stem: '_____ a decision',
            meaning: 'đưa ra quyết định',
            options: ['make', 'reach', 'run', 'paint'],
            answer: 0,
          },
        },
        sourceCount: 1,
        reports: [],
      },
      {
        itemId: reachId,
        version: 1,
        kind: 'vocabulary',
        state: 'pending',
        payload: {
          word: 'reach',
          meaning: 'đạt được',
          collocation: {
            stem: '_____ a decision',
            meaning: 'đưa ra quyết định',
            options: ['reach', 'make', 'swim', 'cook'],
            answer: 0,
          },
          // ^ "make" also appears as a distractor here, and is the OTHER item's
          // correct answer — exactly the ambiguous-distractor scenario.
        },
        sourceCount: 1,
        reports: [],
      },
    ]);

    const dom = await mount(<GameModerationPage />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain(
        'Một lựa chọn nhiễu cũng đúng nghĩa với cụm này ở mục khác trong hàng chờ',
      );

      const approveButtons = Array.from(
        dom.container.querySelectorAll<HTMLButtonElement>('button'),
      ).filter((btn) => btn.textContent?.trim() === 'Duyệt');
      expect(approveButtons).toHaveLength(2);
      expect(approveButtons[0]!.disabled).toBe(true);
      expect(approveButtons[1]!.disabled).toBe(true);

      await click(approveButtons[0]!);
      expect(mockModerate).not.toHaveBeenCalled();
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('does not warn on an unambiguous collocation item', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockListQueue.mockResolvedValue([
      {
        itemId: ITEM_ID,
        version: 1,
        kind: 'vocabulary',
        state: 'pending',
        payload: {
          word: 'schedule',
          meaning: 'lịch trình',
          collocation: {
            stem: 'revise the _____',
            meaning: 'điều chỉnh lịch trình',
            options: ['history', 'noise', 'importance', 'schedule'],
            answer: 3,
          },
        },
        sourceCount: 1,
        reports: [],
      },
    ]);

    const dom = await mount(<GameModerationPage />);
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).not.toContain('Sửa cụm hoặc nghĩa trước khi duyệt');
      const approveBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (btn) => btn.textContent?.trim() === 'Duyệt',
      )!;
      expect(approveBtn.disabled).toBe(false);
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
