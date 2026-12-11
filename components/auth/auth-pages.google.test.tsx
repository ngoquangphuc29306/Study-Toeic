// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { button, change, click, mount } from '@/features/synonym-practice/components/test-utils/dom';

const mock = vi.hoisted(() => ({ params: new URLSearchParams(), oauth: vi.fn(), signIn: vi.fn(), signUp: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useSearchParams: () => mock.params, useRouter: () => ({ replace: mock.replace }) }));
vi.mock('@/lib/auth/actions', () => ({ signIn: mock.signIn, signUp: mock.signUp }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: {
  signInWithOAuth: mock.oauth,
  getSession: async () => ({ data: { session: null } }),
} }) }));
import LoginForm from '@/app/login/login-form';
import SignupPage from '@/app/signup/page';

let dom: Awaited<ReturnType<typeof mount>> | undefined;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.clearAllMocks();
  mock.params = new URLSearchParams({ next: '/app?tab=toeic' });
  mock.oauth.mockResolvedValue({ data: { url: 'https://accounts.google.com' }, error: null });
});
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); });

describe('Google on authentication pages', () => {
  it.each(['login', 'signup'])('allows Google from %s with empty email fields and retains the requested page', async (page) => {
    dom = await mount(page === 'login' ? <LoginForm /> : <SignupPage />);
    const otherPage = page === 'login' ? '/signup' : '/login';
    expect(dom.container.querySelector(`a[href^="${otherPage}?"]`)?.getAttribute('href')).toBe(`${otherPage}?next=${encodeURIComponent('/app?tab=toeic')}`);
    await click(button(dom.container, 'Tiếp tục với Google'));
    expect(mock.oauth).toHaveBeenCalledTimes(1);
    const callback = new URL(mock.oauth.mock.calls[0][0].options.redirectTo);
    expect(callback.searchParams.get('next')).toBe('/app?tab=toeic');
    expect([...dom.container.querySelectorAll('input')].every(input => input.disabled)).toBe(true);
    expect(mock.signIn).not.toHaveBeenCalled();
    expect(mock.signUp).not.toHaveBeenCalled();
  });

  it.each(['oauth_cancelled', 'callback_failed'])('shows a readable message for %s', async (error) => {
    mock.params.set('error', error);
    dom = await mount(<LoginForm />);
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toMatch(/hủy đăng nhập|Không thể hoàn tất/);
    expect(button(dom.container, 'Tiếp tục với Google').disabled).toBe(false);
  });

  it('retains email sign-in and its destination', async () => {
    mock.signIn.mockResolvedValue({ success: false, error: 'Email hoặc mật khẩu không chính xác' });
    dom = await mount(<LoginForm />);
    await change(dom.container.querySelector<HTMLInputElement>('#email')!, 'an@example.com');
    await change(dom.container.querySelector<HTMLInputElement>('#password')!, 'test-password');
    await act(async () => { dom!.container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(mock.signIn).toHaveBeenCalledWith('an@example.com', 'test-password', '/app?tab=toeic');
    expect(dom.container.querySelector('[role="alert"]')?.textContent).toContain('Email hoặc mật khẩu');
  });
});
