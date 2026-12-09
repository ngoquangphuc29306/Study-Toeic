import { beforeEach, expect, it, vi } from 'vitest';
const mocked = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock('@/features/gamification/server/previewAccess', () => ({ personalPreviewAccess: mocked.access }));
import { GET, POST } from './route';
const owner = '11111111-1111-4111-8111-111111111111';
const url = 'http://localhost:3001/api/gamification/community';
beforeEach(() => { vi.clearAllMocks(); mocked.access.mockResolvedValue({ userId: owner, client: { rpc: mocked.rpc } }); });
const post = (body: unknown, origin = 'http://localhost:3001') => new Request(url, {
  method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
});
it('keeps community off for unselected accounts before any RPC', async () => {
  mocked.access.mockResolvedValue(null);
  expect((await GET(new Request(url))).status).toBe(404);
  expect((await POST(post({}))).status).toBe(404);
  expect(mocked.rpc).not.toHaveBeenCalled();
});
it('defaults to weekly XP and binds no-store responses to the verified viewer', async () => {
  mocked.rpc.mockResolvedValue({ data: { status: 'updating' }, error: null });
  const response = await GET(new Request(`${url}?owner=${owner}`));
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(await response.json()).toEqual({ ownerId: owner, data: { status: 'updating' } });
  expect(mocked.rpc).toHaveBeenCalledWith('get_learning_leaderboard', { p_criterion: 'xp', p_period: 'week', p_generation: null, p_cursor: 0 });
});
it('blocks account switch, cross-origin writes and arbitrary RPC payloads', async () => {
  expect((await GET(new Request(`${url}?owner=other`))).status).toBe(409);
  expect((await POST(post({ ownerId: owner, action: 'revoke', reference: owner }, 'https://other.example'))).status).toBe(403);
  expect((await POST(post({ ownerId: owner, action: 'submit_game_answer' }))).status).toBe(400);
  expect(mocked.rpc).not.toHaveBeenCalled();
});
it('sends only source/version/explicit consent and never accepts a score or snapshot', async () => {
  mocked.rpc.mockResolvedValue({ data: { id: owner }, error: null });
  const body = { ownerId: owner, action: 'publish', sourceRef: owner, sourceKind: 'achievement', surface: 'feed',
    sourceRevision: 1, privacyVersion: 2, sensitiveConfirmed: true, xp: 999, snapshot: { value: 999 } };
  expect((await POST(post(body))).status).toBe(400);
  const { xp: _xp, snapshot: _snapshot, ...valid } = body;
  expect((await POST(post(valid))).status).toBe(200);
  expect(mocked.rpc).toHaveBeenCalledWith('publish_learning_share', { p_source_ref: owner, p_source_kind: 'achievement', p_surface: 'feed',
    p_source_revision: 1, p_privacy_version: 2, p_sensitive_confirmed: true });
});
it('distinguishes private content from unavailable backend without raw SQL details', async () => {
  mocked.rpc.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'private internal SQL' } })
    .mockResolvedValueOnce({ data: null, error: { code: 'PGRST202' } });
  const privateResponse = await GET(new Request(`${url}?owner=${owner}&view=profile&subject=${owner}`));
  expect(privateResponse.status).toBe(403); expect(await privateResponse.json()).toEqual({ error: 'NOT_PUBLIC' });
  expect((await GET(new Request(`${url}?owner=${owner}`))).status).toBe(503);
});
