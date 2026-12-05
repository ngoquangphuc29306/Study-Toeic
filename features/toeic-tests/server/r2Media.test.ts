import { describe, expect, it, vi } from 'vitest';
import { createR2MediaClient, r2MediaKey } from './r2Media';

describe('R2 media', () => {
  it('maps an older HTTPS reference and a new object key to the same file', () => {
    const folder = '2019/test1';
    const key = r2MediaKey(folder, 'https://media.example/other/32%2034.mp3?expires=1');
    expect(key).toBe('2019/test1/32 34.mp3');
    expect(r2MediaKey(folder, key)).toBe(key);
    expect(() => r2MediaKey(folder, '../other/test.mp3')).toThrow();
  });
  it('creates an expiring GET signature for a private bucket', async () => {
    vi.stubEnv('TOEIC_R2_ACCOUNT_ID', 'a'.repeat(32));
    vi.stubEnv('TOEIC_R2_BUCKET', 'toeic');
    vi.stubEnv('TOEIC_R2_ACCESS_KEY_ID', 'example');
    vi.stubEnv('TOEIC_R2_SECRET_ACCESS_KEY', 'test-only');
    try {
      const url = new URL(await createR2MediaClient().sign('2019/test1/32 34.mp3', 600));
      expect(url.pathname).toBe('/toeic/2019/test1/32%2034.mp3');
      expect(url.searchParams.get('X-Amz-Expires')).toBe('600');
      expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[a-f0-9]{64}$/);
    } finally { vi.unstubAllEnvs(); }
  });
});
