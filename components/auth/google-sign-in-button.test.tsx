// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { button, click, mount } from '@/features/synonym-practice/components/test-utils/dom';

const mock = vi.hoisted(() => ({ oauth: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { signInWithOAuth: mock.oauth } }) }));
import { GoogleSignInButton } from './google-sign-in-button';

let dom: Awaited<ReturnType<typeof mount>> | undefined;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mock.oauth.mockReset().mockResolvedValue({ data: { url: 'https://accounts.google.com' }, error: null });
});
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); });

describe('Google sign-in', () => {
  it('starts PKCE using the current origin and preserves the lesson destination', async () => {
    const pending = vi.fn();
    dom = await mount(<GoogleSignInButton next="/app?tab=toeic" onPendingChange={pending} />);
    await click(button(dom.container, 'Tiếp tục với Google'));
    const request = mock.oauth.mock.calls[0][0];
    expect(request.provider).toBe('google');
    const callback = new URL(request.options.redirectTo);
    expect(callback.origin).toBe(window.location.origin);
    expect(callback.pathname).toBe('/auth/callback');
    expect(callback.searchParams.get('next')).toBe('/app?tab=toeic');
    expect(pending).toHaveBeenCalledWith(true);
    expect(button(dom.container, /Đang chuyển/).disabled).toBe(true);
  });

  it('blocks double-clicks while waiting for Google', async () => {
    let finish!: (value: unknown) => void;
    mock.oauth.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    dom = await mount(<GoogleSignInButton />);
    const trigger = button(dom.container, 'Tiếp tục với Google');
    await act(async () => { trigger.click(); trigger.click(); });
    expect(mock.oauth).toHaveBeenCalledTimes(1);
    await act(async () => { finish({ data: { url: 'https://accounts.google.com' }, error: null }); });
  });

  it.each(['provider', 'network', 'missing-url'])('shows a safe error and allows retry after %s failure', async (failure) => {
    if (failure === 'network') mock.oauth.mockRejectedValue(new Error('secret error'));
    else mock.oauth.mockResolvedValue({ data: { url: null }, error: failure === 'provider' ? { message: 'secret error' } : null });
    const pending = vi.fn();
    dom = await mount(<GoogleSignInButton next="//evil.test" onPendingChange={pending} />);
    await click(button(dom.container, 'Tiếp tục với Google'));
    const callback = new URL(mock.oauth.mock.calls[0][0].options.redirectTo);
    expect(callback.searchParams.get('next')).toBe('/app');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain('Vui lòng thử lại');
    expect(dom.container.textContent).not.toContain('secret error');
    expect(pending).toHaveBeenLastCalledWith(false);
    expect(button(dom.container, 'Tiếp tục với Google').disabled).toBe(false);
  });

  it('does not start OAuth while the email form is pending', async () => {
    dom = await mount(<GoogleSignInButton disabled />);
    await click(button(dom.container, 'Tiếp tục với Google'));
    expect(mock.oauth).not.toHaveBeenCalled();
  });
});
