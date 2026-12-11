import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mock = vi.hoisted(() => ({ exchange: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { exchangeCodeForSession: mock.exchange } }) }));
import { GET } from './route';

function callback(params: Record<string, string>) {
  return GET(new NextRequest(`https://easy.test/auth/callback?${new URLSearchParams(params)}`));
}

beforeEach(() => { mock.exchange.mockReset().mockResolvedValue({ error: null }); });

describe('auth callback', () => {
  it('exchanges the code and returns to the requested lesson', async () => {
    const response = await callback({ code: 'valid', next: '/app?tab=toeic' });
    expect(mock.exchange).toHaveBeenCalledWith('valid');
    expect(response.headers.get('location')).toBe('https://easy.test/app?tab=toeic');
  });

  it.each(['https://evil.test', '//evil.test', '/\\evil.test', '/\n/evil.test'])('rejects unsafe destination %j', async (next) => {
    expect((await callback({ code: 'valid', next })).headers.get('location')).toBe('https://easy.test/app');
  });

  it('handles Google cancellation without exchanging the code', async () => {
    const response = await callback({ error: 'access_denied', code: 'ignored', next: '/app?tab=toeic' });
    const url = new URL(response.headers.get('location')!);
    expect(mock.exchange).not.toHaveBeenCalled();
    expect(url.pathname).toBe('/login');
    expect(url.searchParams.get('error')).toBe('oauth_cancelled');
    expect(url.searchParams.get('next')).toBe('/app?tab=toeic');
  });

  it.each(['missing', 'expired', 'network'])('returns a retry destination on %s code', async (kind) => {
    if (kind === 'expired') mock.exchange.mockResolvedValue({ error: { message: 'private details' } });
    if (kind === 'network') mock.exchange.mockRejectedValue(new Error('private details'));
    const response = await callback({ ...(kind === 'missing' ? {} : { code: 'bad' }), next: '/app?tab=review' });
    const url = new URL(response.headers.get('location')!);
    expect(url.pathname).toBe('/login');
    expect(url.searchParams.get('error')).toBe('callback_failed');
    expect(url.searchParams.get('next')).toBe('/app?tab=review');
    expect(response.headers.get('location')).not.toContain('private');
  });
});
