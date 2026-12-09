import { expect, it, vi } from 'vitest';
import { loadActivityResult, setLearningGoal, loadPersonalProgress } from './gamificationService';
import { pendingSessionResult } from '../__fixtures__/sessionResult.fixtures';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc }) }));

it('processes a saved activity then reads its authoritative projection', async () => {
  rpc.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ data: pendingSessionResult, error: null });
  expect(await loadActivityResult(pendingSessionResult.reference)).toEqual(pendingSessionResult);
  expect(rpc.mock.calls[0]).toEqual(['process_learning_activity', { p_reference: pendingSessionResult.reference }]);
  expect(rpc.mock.calls[1]).toEqual(['get_learning_progress', { p_view: 'session', p_reference: pendingSessionResult.reference }]);
});
it('keeps a saved lesson pending when allocation is temporarily unavailable', async () => {
  rpc.mockResolvedValueOnce({ error: { message: 'busy' } }).mockResolvedValueOnce({ data: pendingSessionResult, error: null });
  expect((await loadActivityResult(pendingSessionResult.reference)).lessonSaved).toBe(true);
});
it('rejects an unexpected projection instead of manufacturing XP', async () => {
  rpc.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ data: { status: 'confirmed', xp: 100000 }, error: null });
  await expect(loadActivityResult('ref')).rejects.toThrow();
});

it('passes goal revisions and preserves a server conflict', async () => {
  rpc.mockReset();
  rpc.mockResolvedValueOnce({ error: { message: 'VERSION_CONFLICT' } });
  await expect(setLearningGoal({ periodKind: 'week', metric: 'learning_days', target: 3,
    focus: null, repeatWeekly: false, action: 'set', expectedRevision: 2 })).rejects.toThrow('thay đổi');
  expect(rpc.mock.calls[0]).toEqual(['set_learning_goal', { p_period_kind: 'week', p_metric: 'learning_days',
    p_target: 3, p_focus: null, p_repeat_weekly: false, p_action: 'set', p_expected_revision: 2 }]);
});
it('does not accept invented personal-progress totals', async () => {
  rpc.mockReset();
  rpc.mockResolvedValueOnce({ data: { xp: 10, period: 'week' }, error: null });
  await expect(loadPersonalProgress('week')).rejects.toThrow();
});
