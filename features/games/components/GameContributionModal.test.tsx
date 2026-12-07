// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { GameContributionModal } from './GameContributionModal';

const mockGetContribution = vi.fn();
const mockSetContribution = vi.fn();
const mockPreviewContribution = vi.fn();

vi.mock('../content/contributions', () => ({
  getGameContribution: (...args: unknown[]) => mockGetContribution(...args),
  setGameContribution: (...args: unknown[]) => mockSetContribution(...args),
  previewGameContribution: (...args: unknown[]) => mockPreviewContribution(...args),
}));

const COL_ID = '11111111-1111-4111-8111-111111111111';

describe('GameContributionModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetContribution.mockResolvedValue({ existing: false, future: false });
    mockSetContribution.mockResolvedValue(undefined);
    mockPreviewContribution.mockResolvedValue([
      {
        cardId: '22222222-2222-4222-8222-222222222222',
        word: 'invoice',
        meaning: 'hóa đơn',
        partOfSpeech: 'noun',
        shared: false,
      },
    ]);
  });

  it('loads consent + public preview fields and saves toggled settings', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const dom = await mount(
      <GameContributionModal
        collectionId={COL_ID}
        collectionTitle="ETS 2026"
        onClose={vi.fn()}
      />,
    );
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(dom.container.textContent).toContain('invoice');
      expect(dom.container.textContent).toContain('hóa đơn');
      expect(dom.container.textContent).toContain('Bảo vệ quyền riêng tư');

      const existingToggle = dom.container.querySelector<HTMLButtonElement>(
        'button[role="switch"][aria-label="Chia sẻ các từ hiện có trong bộ này"]',
      )!;
      await click(existingToggle);

      const saveBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Lưu cài đặt'),
      )!;
      await click(saveBtn);
      await act(async () => {
        await Promise.resolve();
      });

      expect(mockSetContribution).toHaveBeenCalledWith(COL_ID, {
        existing: true,
        future: false,
      });
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('supports one-click revoke when sharing is already enabled', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    mockGetContribution.mockResolvedValue({ existing: true, future: true });

    const dom = await mount(
      <GameContributionModal
        collectionId={COL_ID}
        collectionTitle="ETS 2026"
        onClose={vi.fn()}
      />,
    );
    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      const revokeBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Thu hồi đóng góp'),
      )!;
      expect(revokeBtn).toBeTruthy();
      await click(revokeBtn);
      await act(async () => {
        await Promise.resolve();
      });

      expect(mockSetContribution).toHaveBeenCalledWith(COL_ID, {
        existing: false,
        future: false,
      });
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});
