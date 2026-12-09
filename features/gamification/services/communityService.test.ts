import { expect, it, vi } from 'vitest';
vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
import { createCommunityService } from './communityService';
import { PersonalPreviewAccessError } from './personalPreviewService';
import { leaderboardDistinctPodiumFixture as leaderboardFixture } from '../components/__fixtures__/community.fixtures';
it('accepts a valid projection and retains the server generation', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ownerId: 'me', data: leaderboardFixture })));
  expect(await createCommunityService('me', fetcher).leaderboard('xp', 'week')).toEqual(leaderboardFixture);
});
it('binds every read to its owner and rejects another owner response', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ownerId: 'other', data: {} })));
  await expect(createCommunityService('me', fetcher).leaderboard('xp', 'week')).rejects.toBeInstanceOf(PersonalPreviewAccessError);
  expect(String(fetcher.mock.calls[0][0])).toContain('owner=me');
  expect(fetcher.mock.calls[0][1]).toMatchObject({ cache: 'no-store', credentials: 'same-origin' });
});
it('keeps private content errors distinct from expired access', async () => {
  const fetcher = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ error: 'NOT_PUBLIC' }), { status: 403 }));
  await expect(createCommunityService('me', fetcher).profile()).rejects.toMatchObject({ code: 'NOT_PUBLIC' });
});
it('rejects malformed projection and external avatar URLs', async () => {
  const fetcher = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ ownerId: 'me', data: { ...leaderboardFixture,
    top: [{ ...leaderboardFixture.top[0], avatarUrl: 'https://example.com/private.png' }] } })));
  await expect(createCommunityService('me', fetcher).leaderboard('xp', 'week')).rejects.toThrow();
});
