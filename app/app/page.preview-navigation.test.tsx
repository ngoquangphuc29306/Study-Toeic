import { afterEach, expect, it, vi } from 'vitest';
const access = vi.hoisted(() => vi.fn());
vi.mock('@/features/gamification/server/previewAccess', () => ({ personalPreviewAccess: access }));
vi.mock('./AppPageContent', () => ({ default: () => null }));
import Page from './page';
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
it('never checks preview access or enables navigation in production', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  expect((await Page()).props.localProgressUserId).toBeUndefined();
  expect(access).not.toHaveBeenCalled();
});
it('passes only the server-verified selected account in development', async () => {
  vi.stubEnv('NODE_ENV', 'development'); access.mockResolvedValue({ userId: 'selected-owner' });
  expect((await Page()).props.localProgressUserId).toBe('selected-owner');
});
it('keeps the menu disabled for an unselected development account', async () => {
  vi.stubEnv('NODE_ENV', 'development'); access.mockResolvedValue(null);
  expect((await Page()).props.localProgressUserId).toBeUndefined();
});
it('keeps the existing page available when the local preview check fails', async () => {
  vi.stubEnv('NODE_ENV', 'development'); access.mockRejectedValue(new Error('network unavailable'));
  expect((await Page()).props.localProgressUserId).toBeUndefined();
});
