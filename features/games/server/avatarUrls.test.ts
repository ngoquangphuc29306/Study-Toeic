import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { invalidateAvatarUrls, signAvatarUrls } from './avatarUrls';
const getSession = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getSession } }) }));
beforeEach(() => {
  invalidateAvatarUrls();
  getSession.mockResolvedValue({ data: { session: { user: { id: 'one' } } } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const path = '11111111-1111-4111-8111-111111111111/avatar.jpg';
function mockFetch() {
  const fn = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ urls: { [path]: 'https://example.com/avatar?token=one' } })));
  vi.stubGlobal('fetch', fn); return fn;
}
it('reuses signed URLs and coalesces concurrent path requests', async () => {
  const fetch = mockFetch();
  const [a, b] = await Promise.all([signAvatarUrls([path]), signAvatarUrls([path, path])]);
  expect(a).toEqual(b);
  await signAvatarUrls([path]);
  expect(fetch).toHaveBeenCalledOnce();
});
it('renews on expiry, invalidation, and account change', async () => {
  vi.useFakeTimers(); const fetch = mockFetch();
  await signAvatarUrls([path]);
  vi.advanceTimersByTime(56 * 60000); await signAvatarUrls([path]);
  invalidateAvatarUrls(path); await signAvatarUrls([path]);
  getSession.mockResolvedValue({ data: { session: { user: { id: 'two' } } } });
  await signAvatarUrls([path]);
  expect(fetch).toHaveBeenCalledTimes(4);
});
it('does not cache errors or accept unexpected response paths', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 503 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ urls: { other: 'https://example.com/other' } })));
  vi.stubGlobal('fetch', fetch);
  expect(await signAvatarUrls([path])).toEqual({});
  expect(await signAvatarUrls([path])).toEqual({});
});
it('another viewer fetches a replaced avatar immediately when the roster source revision changes', async () => {
  const nextPath = path.replace('avatar.jpg', 'avatar-22222222-2222-4222-8222-222222222222.jpg');
  const fetch = vi.fn().mockImplementation(async (_url, init) => new Response(JSON.stringify({ urls:
    Object.fromEntries(JSON.parse(init.body).paths.map((p: string) => [p, `https://example.com/${p}`])),
  })));
  vi.stubGlobal('fetch', fetch);
  const old = (await signAvatarUrls([path]))[path];
  const fresh = (await signAvatarUrls([nextPath]))[nextPath];
  expect(fresh).not.toBe(old);
  expect(fetch).toHaveBeenCalledTimes(2);
});
