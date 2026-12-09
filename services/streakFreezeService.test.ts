import { expect, it, vi } from 'vitest';
vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
import { syncStreakWithFreeze } from './streakFreezeService';
it('keeps legacy callers on their existing data path without a new RPC', async () => {
  const query = { select: vi.fn(), eq: vi.fn(), update: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: {
    user_id: 'owner', freeze_count: 1, frozen_dates: [], last_milestone_awarded: 0 }, error: null }) };
  query.select.mockReturnValue(query); query.eq.mockReturnValue(query); query.update.mockReturnValue(query);
  const client = { rpc: vi.fn(), from: vi.fn().mockReturnValue(query) };
  const result = await syncStreakWithFreeze(client, 'owner', new Set(['2026-12-09']), new Date('2026-12-09T10:00:00+07:00'));
  expect(client.rpc).not.toHaveBeenCalled();
  expect(result.freezeCount).toBe(1);
});
it('reads authoritative status only when the migrated caller explicitly opts in', async () => {
  const client = { rpc: vi.fn().mockResolvedValue({ data: { baselineReady: true, currentStreak: 10, freezeCount: 2, frozenDates: [] } }), from: vi.fn() };
  const result = await syncStreakWithFreeze(client, 'owner', new Set(), new Date(), true);
  expect(client.rpc).toHaveBeenCalledWith('get_learning_day_status');
  expect(client.from).not.toHaveBeenCalled();
  expect(result).toMatchObject({ streak: 10, freezeCount: 2 });
});
it.each([
  { data: null, error: { code: 'NETWORK_ERROR' } },
  { data: { baselineReady: true, currentStreak: null, freezeCount: 2 } },
])('never falls through to the legacy writer when authoritative status is unavailable', async response => {
  const client = { rpc: vi.fn().mockResolvedValue(response), from: vi.fn() };
  await expect(syncStreakWithFreeze(client, 'owner', new Set(), new Date(), true)).rejects.toThrow();
  expect(client.from).not.toHaveBeenCalled();
});
