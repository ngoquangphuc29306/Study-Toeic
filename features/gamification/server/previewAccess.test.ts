import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const auth = vi.hoisted(() => ({ getUser: vi.fn(), create: vi.fn(), rpc: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: auth.create }));
import { personalPreviewAccess } from './previewAccess';
const owner = '11111111-1111-4111-8111-111111111111';
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
it('allows authenticated rollout only with the exact server switch', async () => {
  vi.stubEnv('GAMIFICATION_PREVIEW_USER_IDS', '');
  vi.stubEnv('GAMIFICATION_ENABLED', 'true');
  auth.create.mockResolvedValue({ auth: { getUser: auth.getUser }, rpc: auth.rpc });
  auth.rpc.mockResolvedValue({ data: { status: 'ready' }, error: null });
  auth.getUser.mockResolvedValue({ data: { user: { id: owner } }, error: null });
  expect((await personalPreviewAccess())?.userId).toBe(owner);
  auth.rpc.mockResolvedValue({ data: { status: 'needs_baseline' }, error: null });
  expect(await personalPreviewAccess()).toBeNull();
  auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
  expect(await personalPreviewAccess()).toBeNull();
});
it.each(['', '*', 'true', 'not-a-user'])('denies %s without creating a database client', async value => {
  vi.stubEnv('GAMIFICATION_PREVIEW_USER_IDS', value);
  expect(await personalPreviewAccess()).toBeNull();
  expect(auth.create).not.toHaveBeenCalled();
});
it('verifies identity with getUser and accepts only the selected account', async () => {
  vi.stubEnv('GAMIFICATION_PREVIEW_USER_IDS', owner);
  auth.create.mockResolvedValue({ auth: { getUser: auth.getUser } });
  auth.getUser.mockResolvedValueOnce({ data: { user: { id: '22222222-2222-4222-8222-222222222222' } }, error: null })
    .mockResolvedValueOnce({ data: { user: { id: owner } }, error: null });
  expect(await personalPreviewAccess()).toBeNull();
  expect((await personalPreviewAccess())?.userId).toBe(owner);
});
