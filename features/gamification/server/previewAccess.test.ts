import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const auth = vi.hoisted(() => ({ getUser: vi.fn(), create: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: auth.create }));
import { personalPreviewAccess } from './previewAccess';
const owner = '11111111-1111-4111-8111-111111111111';
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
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
