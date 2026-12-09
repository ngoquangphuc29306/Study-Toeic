import { expect, it, vi } from 'vitest';
vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn(() => { throw new Error('No direct RPC allowed'); }) }));
import { createPersonalPreviewService, PersonalPreviewAccessError } from './personalPreviewService';
import { loadedPersonalProgressFixture } from '../__fixtures__/personalProgress.fixtures';
it('uses only the private API with owner and no-store', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ ownerId: 'owner', data: loadedPersonalProgressFixture }));
  const api = createPersonalPreviewService('owner', fetcher);
  expect(await api.progress('week')).toEqual(loadedPersonalProgressFixture);
  expect(fetcher.mock.calls[0][0]).toBe('/api/gamification/personal?owner=owner&view=overview&period=week');
  expect(fetcher.mock.calls[0][1]).toMatchObject({ credentials: 'same-origin', cache: 'no-store' });
});
it('rejects another account response and disabled rollout', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ ownerId: 'other', data: loadedPersonalProgressFixture }))
    .mockResolvedValueOnce(Response.json({ error: 'FEATURE_UNAVAILABLE' }, { status: 404 }));
  const api = createPersonalPreviewService('owner', fetcher);
  await expect(api.progress('week')).rejects.toBeInstanceOf(PersonalPreviewAccessError);
  await expect(api.progress('week')).rejects.toBeInstanceOf(PersonalPreviewAccessError);
});
it('never retries a conflicting mutation or submits a learning result', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ error: 'VERSION_CONFLICT' }, { status: 409 }));
  await expect(createPersonalPreviewService('owner', fetcher).pause(true, 2)).rejects.toThrow('thay đổi');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string)).toEqual({ action: 'pause', paused: true, expectedVersion: 2, ownerId: 'owner' });
});
it('uses only the current owner privacy contract and rejects malformed consent', async () => {
  const data = { version: 0, leaderboard: false, hall: false, activity: false, profile: false, autoShareTypes: [] };
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ ownerId: 'owner', data }))
    .mockResolvedValueOnce(Response.json({ ownerId: 'owner', data: { ...data, version: 1, profile: true } }))
    .mockResolvedValueOnce(Response.json({ ownerId: 'owner', data: { ...data, profile: null } }));
  const api = createPersonalPreviewService('owner', fetcher);
  expect(await api.privacy()).toEqual(data);
  expect((await api.setPrivacy({ profile: true }, 0)).profile).toBe(true);
  expect(JSON.parse(fetcher.mock.calls[1][1]!.body as string)).toEqual({ action: 'privacy', patch: { profile: true }, expectedVersion: 0, ownerId: 'owner' });
  await expect(api.privacy()).rejects.toThrow('không hợp lệ');
});
