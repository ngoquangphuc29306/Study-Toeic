import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { signAvatarPaths } from './avatarSigning';
const storage = vi.hoisted(() => ({ info: vi.fn(), download: vi.fn(), upload: vi.fn(), createSignedUrls: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ storage: { from: () => storage } }) }));
const path = '11111111-1111-4111-8111-111111111111/avatar.jpg';
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.now() + 10 * 60000);
  vi.clearAllMocks();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-server-key');
  storage.createSignedUrls.mockImplementation(async (paths: string[]) => ({ data: paths.map(path => ({ path, signedUrl: `https://example.com/${path}` })) }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
it('signs immutable thumbnails but returns the original source path as its map key', async () => {
  storage.info.mockResolvedValue({ data: { version: 'v1', size: 1000 } });
  const urls = await signAvatarPaths([path, path, '../private', path.replace('/avatar.jpg', '/other.jpg')]);
  expect(Object.keys(urls)).toEqual([path]);
  expect(urls[path]).toContain('/thumbs/');
  expect(storage.createSignedUrls).toHaveBeenCalledOnce();
  expect(storage.download).not.toHaveBeenCalled();
  const versioned = path.replace('avatar.jpg', 'avatar-22222222-2222-4222-8222-222222222222.jpg');
  expect((await signAvatarPaths([versioned]))[versioned]).toContain('/thumbs/');
});
it('falls back on storage errors and refreshes legacy metadata after its short cache expires', async () => {
  vi.advanceTimersByTime(6 * 60000);
  storage.info.mockResolvedValueOnce({ error: { message: 'unavailable' } });
  expect((await signAvatarPaths([path]))[path]).toBe(`https://example.com/${path}`);
  storage.info.mockResolvedValue({ data: { version: 'v1', size: 1000 } });
  const first = (await signAvatarPaths([path]))[path];
  vi.advanceTimersByTime(6 * 60000);
  storage.info.mockResolvedValue({ data: { version: 'v2', size: 1000 } });
  expect((await signAvatarPaths([path]))[path]).not.toBe(first);
});
