import { beforeEach, expect, it, vi } from 'vitest';
import { loadActivityResult, loadLearningSessionResult, setLearningGoal, loadPersonalProgress, loadBadges, setLearningPreferences, claimLearningFeedback } from './gamificationService';
import { badgeGroupFixtures, profileAppearanceFixture } from '../__fixtures__/personalProgress.fixtures';
import { pendingSessionResult } from '../__fixtures__/sessionResult.fixtures';
const rpc = vi.hoisted(() => vi.fn());
beforeEach(() => rpc.mockReset());
it('loads a source-bound session summary without re-submitting its learning result', async () => {
  rpc.mockReset();
  rpc.mockResolvedValue({ data: { ...pendingSessionResult, feedbackReference: null }, error: null });
  expect((await loadLearningSessionResult('game', pendingSessionResult.reference)).status).toBe('pending');
  expect(rpc).toHaveBeenCalledExactlyOnceWith('get_learning_session_result', {
    p_kind: 'game', p_reference: pendingSessionResult.reference, p_receipts: null,
  });
});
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
it('accepts the Supabase RPC thenable without requiring a Promise.catch method', async () => {
  const processing = Promise.resolve({ data: null, error: null });
  rpc.mockReturnValueOnce({ then: processing.then.bind(processing) })
    .mockResolvedValueOnce({ data: pendingSessionResult, error: null });
  expect(await loadActivityResult(pendingSessionResult.reference)).toEqual(pendingSessionResult);
  expect(rpc).toHaveBeenCalledTimes(2);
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
it('saves appearance without changing publication settings', async () => {
  rpc.mockReset();
  const data = { asOf: '2026-12-09T03:00:00Z', groups: badgeGroupFixtures, appearance: profileAppearanceFixture };
  rpc.mockResolvedValueOnce({ data, error: null });
  expect(await setLearningPreferences({ selectedBadges: profileAppearanceFixture.selectedBadges })).toEqual(data);
  expect(rpc.mock.calls[0]).toEqual(['set_learning_preferences', { p_patch: { selectedBadges: profileAppearanceFixture.selectedBadges } }]);
  rpc.mockResolvedValueOnce({ data: { ...data, groups: [] }, error: null });
  await expect(loadBadges()).rejects.toThrow();
});
it('requires an authoritative feedback claim instead of making up rewards', async () => {
  rpc.mockReset();
  const feedback = { levels: [], badges: [], goals: [], reminder: false, statusChanged: false };
  rpc.mockResolvedValueOnce({ data: feedback, error: null });
  expect(await claimLearningFeedback('overview')).toEqual(feedback);
  expect(rpc.mock.calls[0]).toEqual(['claim_learning_feedback', { p_context: 'overview', p_reference: null }]);
});
