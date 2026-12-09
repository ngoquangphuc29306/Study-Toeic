import { beforeEach, expect, it, vi } from 'vitest';
import { resetAllProgress, resetProgress } from './progressService';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc }) }));
beforeEach(() => rpc.mockResolvedValue({ error: null }));

it('resets one vocabulary through the authorized RPC', async () => {
  await resetProgress('word-id');
  expect(rpc).toHaveBeenLastCalledWith('reset_vocabulary_progress', { p_vocabulary_id: 'word-id' });
});
it('resets all progress without sending a client supplied owner', async () => {
  await resetAllProgress();
  expect(rpc).toHaveBeenLastCalledWith('reset_vocabulary_progress', { p_vocabulary_id: null });
});
it('reports a failed reset', async () => {
  rpc.mockResolvedValueOnce({ error: { message: 'offline' } });
  await expect(resetProgress('word-id')).rejects.toThrow('Không thể đặt lại tiến độ');
});
