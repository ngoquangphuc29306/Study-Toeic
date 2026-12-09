import { beforeEach, expect, it, vi } from 'vitest';
const mocked = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock('@/features/gamification/server/previewAccess', () => ({ personalPreviewAccess: mocked.access }));
import { GET, POST } from './route';
const owner = '11111111-1111-4111-8111-111111111111';
const url = 'http://localhost:3001/api/gamification/personal';
it('confirms rollout admission without loading learning data or writing a receipt', async () => {
  const response = await GET(new Request(`${url}?owner=${owner}&view=access`));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ownerId: owner, data: { enabled: true } });
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(mocked.rpc).not.toHaveBeenCalled();
});
beforeEach(() => { vi.clearAllMocks(); mocked.access.mockResolvedValue({ userId: owner, client: { rpc: mocked.rpc } }); });
const post = (body: unknown, origin = 'http://localhost:3001') => new Request(url, {
  method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
});
it('denies disabled access before any RPC', async () => {
  mocked.access.mockResolvedValue(null);
  expect((await GET(new Request(url))).status).toBe(404);
  expect((await POST(post({ ownerId: owner, action: 'pause', paused: true, expectedVersion: 0 }))).status).toBe(404);
  expect(mocked.rpc).not.toHaveBeenCalled();
});
it('returns private owner-scoped data without caching', async () => {
  mocked.rpc.mockResolvedValue({ data: { pending: true }, error: null });
  const response = await GET(new Request(`${url}?owner=${owner}&view=overview&period=week`));
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(await response.json()).toEqual({ ownerId: owner, data: { pending: true } });
  expect(mocked.rpc).toHaveBeenCalledWith('get_learning_progress', { p_view: 'overview', p_reference: null, p_period: 'week' });
});
it('loads only owner vocabulary and flattens progress without a source write', async () => {
  const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(), abortSignal: vi.fn() };
  for (const method of ['select', 'eq', 'order', 'range'] as const) query[method].mockReturnValue(query);
  query.abortSignal.mockResolvedValue({ data: [{ id: 'word', user_id: owner, word: 'learn', meaning: 'học',
    progress: { status: 'learning', review_count: 2 }, topic: { id: 'topic', title: 'Topic' } }], error: null });
  const from = vi.fn().mockReturnValue(query);
  mocked.access.mockResolvedValue({ userId: owner, client: { rpc: mocked.rpc, from } });
  const response = await GET(new Request(`${url}?owner=${owner}&view=lesson`));
  expect(response.status).toBe(200);
  expect(query.eq).toHaveBeenCalledWith('user_id', owner);
  expect(query.range).toHaveBeenCalledWith(0, 999);
  expect((await response.json()).data).toEqual({ vocabularies: [{ id: 'word', user_id: owner, word: 'learn',
    meaning: 'học', status: 'learning', review_count: 2 }], topics: [{ id: 'topic', title: 'Topic' }] });
  expect(mocked.rpc).not.toHaveBeenCalled();
  query.abortSignal.mockResolvedValue({ data: [{ id: 'other', user_id: 'other' }], error: null });
  expect((await GET(new Request(`${url}?owner=${owner}&view=lesson`))).status).toBe(403);
});
it('rejects a delayed write after account switch and cross-origin requests', async () => {
  expect((await POST(post({ ownerId: 'other', action: 'pause', paused: true, expectedVersion: 0 }))).status).toBe(409);
  expect((await POST(post({ ownerId: owner, action: 'pause', paused: true, expectedVersion: 0 }, 'https://other.example'))).status).toBe(403);
  expect(mocked.rpc).not.toHaveBeenCalled();
});
it('does not accept public consent or arbitrary RPC names through preferences', async () => {
  expect((await POST(post({ ownerId: owner, action: 'preferences', patch: { leaderboard: true } }))).status).toBe(400);
  expect((await POST(post({ ownerId: owner, action: 'submit_game_answer', p_answer: 1 }))).status).toBe(400);
  expect(mocked.rpc).not.toHaveBeenCalled();
});
it('preserves version conflicts without retrying the mutation', async () => {
  mocked.rpc.mockResolvedValue({ data: null, error: { code: '40001', message: 'VERSION_CONFLICT' } });
  const response = await POST(post({ ownerId: owner, action: 'goal', change: { periodKind: 'day', metric: 'active_minutes',
    target: 10, focus: null, repeatWeekly: false, action: 'set', expectedRevision: 2 } }));
  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({ error: 'VERSION_CONFLICT' });
  expect(mocked.rpc).toHaveBeenCalledTimes(1);
});
it('keeps privacy separate from appearance and requires a valid versioned patch', async () => {
  mocked.rpc.mockResolvedValue({ data: { version: 1 }, error: null });
  expect((await GET(new Request(`${url}?owner=${owner}&view=privacy`))).status).toBe(200);
  expect(mocked.rpc).toHaveBeenLastCalledWith('get_learning_privacy');
  expect((await POST(post({ ownerId: owner, action: 'privacy', patch: { profile: true }, expectedVersion: 0 }))).status).toBe(200);
  expect(mocked.rpc).toHaveBeenLastCalledWith('set_learning_privacy', { p_patch: { profile: true }, p_expected_privacy_version: 0 });
  const count = mocked.rpc.mock.calls.length;
  expect((await POST(post({ ownerId: owner, action: 'privacy', patch: { profile: null }, expectedVersion: 0 }))).status).toBe(400);
  expect((await POST(post({ ownerId: owner, action: 'privacy', patch: { profile: true } }))).status).toBe(400);
  expect(mocked.rpc).toHaveBeenCalledTimes(count);
});
it('delegates admin permission to server RPC and rejects unversioned or arbitrary corrections', async () => {
  mocked.rpc.mockResolvedValueOnce({ data: null, error: { code: '42501' } });
  const change = { subjectId: owner, objectKind: 'receipt', objectId: owner, action: 'exclude', reason: 'Confirmed wrong source' };
  expect((await POST(post({ ownerId: owner, action: 'admin_preview', change }))).status).toBe(403);
  expect(mocked.rpc).toHaveBeenLastCalledWith('preview_learning_adjustment', { p_subject: owner, p_object_kind: 'receipt',
    p_object_id: owner, p_action: 'exclude', p_reason: 'Confirmed wrong source' });
  expect((await POST(post({ ownerId: owner, action: 'admin_apply', change }))).status).toBe(400);
  expect((await POST(post({ ownerId: owner, action: 'admin_apply', change: { ...change, objectKind: 'total_xp' },
    expectedVersion: 1, requestKey: owner }))).status).toBe(400);
  expect(mocked.rpc).toHaveBeenCalledTimes(1);
});
