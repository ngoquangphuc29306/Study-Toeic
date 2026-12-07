import { describe, expect, it, vi } from 'vitest';
import {
  createGameContributionService,
  GameContentError,
  type GameContentRpcClient,
} from './contributions';

const COL_ID = '11111111-1111-4111-8111-111111111111';
const ITEM_ID = '22222222-2222-4222-8222-222222222222';
const TARGET_ID = '33333333-3333-4333-8333-333333333333';

function makeClient(impl: GameContentRpcClient['rpc']): GameContentRpcClient {
  return { rpc: impl };
}

describe('createGameContributionService', () => {
  it('reads and updates learner contribution consent and maps preview rows', async () => {
    const rpc = vi.fn<GameContentRpcClient['rpc']>(async (fn) => {
      if (fn === 'get_game_contribution') {
        return { data: { existing: true, future: false }, error: null };
      }
      if (fn === 'set_game_contribution') {
        return { data: null, error: null };
      }
      if (fn === 'preview_game_contribution') {
        return {
          data: [
            {
              card_id: ITEM_ID,
              word: 'invoice',
              meaning: 'hóa đơn',
              part_of_speech: 'noun',
              shared: true,
            },
          ],
          error: null,
        };
      }
      return { data: null, error: null };
    });

    const service = createGameContributionService(makeClient(rpc));
    const consent = await service.getGameContribution(COL_ID);
    expect(consent).toEqual({ existing: true, future: false });

    await service.setGameContribution(COL_ID, { existing: true, future: true });
    expect(rpc).toHaveBeenCalledWith('set_game_contribution', {
      p_collection: COL_ID,
      p_existing: true,
      p_future: true,
    });

    const rows = await service.previewGameContribution(COL_ID, { limit: 25, offset: 0 });
    expect(rows).toEqual([
      {
        cardId: ITEM_ID,
        word: 'invoice',
        meaning: 'hóa đơn',
        partOfSpeech: 'noun',
        shared: true,
      },
    ]);
  });

  it('lists moderation queue and maps permission / stale version errors', async () => {
    const rpc = vi.fn<GameContentRpcClient['rpc']>(async (fn) => {
      if (fn === 'game_moderation_queue') {
        return {
          data: [
            {
              item_id: ITEM_ID,
              version: 2,
              kind: 'vocabulary',
              state: 'pending',
              payload: { word: 'revised', meaning: 'đã sửa đổi', partOfSpeech: 'adjective' },
              source_count: 3,
              reports: ['Nghĩa chưa sát ngữ cảnh'],
            },
          ],
          error: null,
        };
      }
      return { data: null, error: { code: 'P0001', message: 'Stale moderation version' } };
    });

    const service = createGameContributionService(makeClient(rpc));
    const items = await service.listGameModerationQueue({ state: 'pending' });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      itemId: ITEM_ID,
      version: 2,
      kind: 'vocabulary',
      sourceCount: 3,
      reports: ['Nghĩa chưa sát ngữ cảnh'],
    });

    await expect(
      service.moderateGameContent({
        itemId: ITEM_ID,
        version: 1,
        action: 'approve',
      }),
    ).rejects.toMatchObject({ code: 'STALE_VERSION' });
  });

  it('rejects non-UUID input and missing merge target before hitting RPC', async () => {
    const rpc = vi.fn<GameContentRpcClient['rpc']>();
    const service = createGameContributionService(makeClient(rpc));

    await expect(service.getGameContribution('not-a-uuid')).rejects.toBeInstanceOf(GameContentError);
    await expect(
      service.moderateGameContent({ itemId: ITEM_ID, version: 1, action: 'merge' }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });

    rpc.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'permission denied' } });
    await expect(
      service.moderateGameContent({ itemId: ITEM_ID, version: 1, action: 'merge', targetId: TARGET_ID }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
