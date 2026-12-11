'use client';

import React, { useState, useTransition, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { signIn } from '@/lib/auth/actions';
import { getSafeRedirectPath } from '@/lib/auth/safe-redirect';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';

export default function LoginForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const callbackError = searchParams.get('error');
    if (callbackError === 'oauth_cancelled') return 'Bạn đã hủy đăng nhập Google. Hãy thử lại khi sẵn sàng.';
    if (callbackError === 'callback_failed') return 'Không thể hoàn tất xác thực. Vui lòng đăng nhập lại.';
    return null;
  });
  const [isPending, startTransition] = useTransition();
  const [isGooglePending, setIsGooglePending] = useState(false);
  const isBusy = isPending || isGooglePending;

  // Parse and validate next parameter - memoized to avoid recalculation
  const redirectTo = useMemo(() => {
    const nextParam = searchParams.get('next');
    return getSafeRedirectPath(nextParam);
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);

    startTransition(async () => {
      const result = await signIn(email, password, redirectTo);
      if (!result.success && result.error) {
        setError(result.error);
      }
      // If success, signIn action will redirect to redirectTo
    });
  };

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent p-0.5 mb-4 shadow-lg shadow-card">
            <div className="w-full h-full bg-surface rounded-[14px] flex items-center justify-center text-accent-text font-extrabold text-2xl">
              🌸
            </div>
          </div>
          <h1 className="text-2xl font-bold text-ink mb-1">Đăng nhập</h1>
          <p className="text-sm text-ink-3">Chào mừng trở lại với EasyTOEIC</p>
        </div>

        {/* Login Form Card */}
        <div className="bg-surface rounded-3xl border border-line p-8 shadow-lg shadow-card/20">
          <GoogleSignInButton next={redirectTo} disabled={isPending} onPendingChange={setIsGooglePending} />
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email Field */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink mb-2">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isBusy}
                className="w-full px-4 py-3 bg-canvas border border-line rounded-xl text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                placeholder="your@email.com"
                autoComplete="email"
              />
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-ink mb-2">
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isBusy}
                  className="w-full px-4 py-3 bg-canvas border border-line rounded-xl text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed pr-12"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isBusy}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-accent-text transition-colors disabled:opacity-50"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div
                className="bg-rose-bg border border-rose-fg/30 text-rose-fg px-4 py-3 rounded-xl text-sm"
                role="alert"
                aria-live="polite"
              >
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isBusy}
              className="w-full bg-accent text-on-accent font-medium py-3 px-6 rounded-full hover:shadow-lg hover:shadow-card transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-on-accent border-t-transparent rounded-full animate-spin" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <>
                  <LogIn size={20} />
                  <span>Đăng nhập</span>
                </>
              )}
            </button>
          </form>

          {/* Forgot Password Link */}
          <div className="mt-4 text-center">
            <Link
              href="/forgot-password"
              className="text-sm text-ink-3 hover:text-accent-text hover:underline transition-colors"
            >
              Quên mật khẩu?
            </Link>
          </div>

          {/* Sign Up Link */}
          <div className="mt-4 text-center">
            <p className="text-sm text-ink-2">
              Chưa có tài khoản?{' '}
              <Link
                href={`/signup?next=${encodeURIComponent(redirectTo)}`}
                className="text-accent-text hover:text-accent-text font-medium hover:underline transition-colors"
              >
                Tạo tài khoản
              </Link>
            </p>
          </div>
        </div>

        {/* Footer Note */}
        <p className="text-center text-xs text-ink-3 mt-6">
          Bằng việc đăng nhập, bạn đồng ý với các điều khoản sử dụng của EasyTOEIC
        </p>
      </div>
    </div>
  );
}
