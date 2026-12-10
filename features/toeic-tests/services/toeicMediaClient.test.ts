import { describe, expect, it, vi } from 'vitest';
import { createBrowserToeicMediaClient, createToeicMediaClient } from './toeicMediaClient';

describe('TOEIC media client', () => {
  it('shares in-flight audio requests and signs the image in the same batch', async () => {
    const fetcher = vi.fn(async (_test: string, paths: readonly string[]) => paths.map(path => ({
      path, signedUrl: path + '?signed', expiresAt: '2099-01-01T00:00:00Z',
    })));
    const client = createToeicMediaClient(fetcher);
    const result = await Promise.all(['audio', 'image', 'audio'].map(path => client.get('test', path)));
    expect(fetcher.mock.calls).toEqual([['test', ['audio', 'image']]]);
    expect(result.map(item => item.path)).toEqual(['audio', 'image', 'audio']);
  });

  it('recovers the audio if a sibling image fails signing', async () => {
    const client = createToeicMediaClient(async (_test, paths) => {
      if (paths.includes('image')) throw new Error('missing');
      return [{ path: 'audio', signedUrl: 'audio', expiresAt: '2099-01-01T00:00:00Z' }];
    });
    const result = await Promise.allSettled(['image', 'audio'].map(path => client.get('test', path)));
    expect(result.map(item => item.status)).toEqual(['rejected', 'fulfilled']);
  });
  it('splits more than 20 paths into separate requests instead of failing the batch', async () => {
    const fetcher = vi.fn(async (_test: string, paths: readonly string[]) => paths.map(path => ({
      path, signedUrl: path + '?signed', expiresAt: '2099-01-01T00:00:00Z',
    })));
    const client = createToeicMediaClient(fetcher);
    const paths = Array.from({ length: 45 }, (_, index) => `audio/${index}.mp3`);
    const results = await Promise.all(paths.map(path => client.get('test', path)));
    expect(fetcher.mock.calls.map(call => call[1].length)).toEqual([20, 20, 5]);
    expect(results.map(item => item.path)).toEqual(paths);
    await client.get('test', 'audio/44.mp3');
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it('caches signed URLs and refreshes near expiry', async () => {
    let now = Date.parse('2026-08-05T00:00:00.000Z');
    const fetcher = vi.fn().mockResolvedValue([{ path: 'audio/a.mp3', signedUrl: 'url', expiresAt: '2026-08-05T00:02:00.000Z' }]);
    const client = createToeicMediaClient(fetcher, () => now);
    await client.get('test', 'audio/a.mp3');
    await client.get('test', 'audio/a.mp3');
    expect(fetcher).toHaveBeenCalledTimes(1);
    now += 80_000;
    await client.get('test', 'audio/a.mp3');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('sends canonical external URLs unchanged to the media route', async () => {
    const value = 'https://qfhmnlvgweznzcsoijyr.supabase.co/storage/v1/object/public/mock-test-media/2026/t1/1.webp';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [{ path: value, signedUrl: value, expiresAt: '2026-08-05T00:10:00.000Z', sourceType: 'external_url' }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      await createBrowserToeicMediaClient().get('test-id', value);
      const request = JSON.parse(fetchMock.mock.calls[0][1].body as string) as { paths: string[] };
      expect(request.paths).toEqual([value]);
      expect(request.paths[0]).not.toMatch(/^\[/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
