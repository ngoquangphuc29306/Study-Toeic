'use client';

import React, { Suspense, useState, useTransition, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signUp } from '@/lib/auth/actions';
import { createClient } from '@/lib/supabase/client';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { getSafeRedirectPath } from '@/lib/auth/safe-redirect';

export default function SignupPage() {
  return (
    <Suspense fallback={<div role="status" className="min-h-screen bg-canvas flex items-center justify-center text-ink-3">Đang tải...</div>}>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = getSafeRedirectPath(searchParams.get('next'));
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isGooglePending, setIsGooglePending] = useState(false);
  const isBusy = isPending || isGooglePending;

  // Check if user is already authenticated - redirect to home
  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.replace(redirectTo);
      }
    };
    checkAuth();
  }, [router, redirectTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await signUp(displayName, email, password, confirmPassword);

      if (!result.success && result.error) {
        setError(result.error);
      } else if (result.success && result.message) {
        setSuccessMessage(result.message);
        // Clear form on success
        setDisplayName('');
        setEmail('');
        setPassword('');
        setConfirmPassword('');
      }
      // If session created, signUp action will redirect
    });
  };

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent p-0.5 mb-4 shadow-lg shadow-card">
            <div className="w-full h-full bg-surface rounded-[14px] flex items-center justify-center text-accent-text font-extrabold text-2xl">
              🌸
            </div>
          </div>
          <h1 className="text-2xl font-bold text-ink mb-1">Tạo tài khoản</h1>
          <p className="text-sm text-ink-3">Bắt đầu học từ vựng TOEIC hiệu quả</p>
        </div>

        {/* Signup Form Card */}
        <div className="bg-surface rounded-3xl border border-line p-8 shadow-lg shadow-card/20">
          <GoogleSignInButton next={redirectTo} disabled={isPending} onPendingChange={setIsGooglePending} />
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Display Name Field */}
            <div>
              <label htmlFor="displayName" className="block text-sm font-medium text-ink mb-2">
                Tên hiển thị
              </label>
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                disabled={isBusy}
                className="w-full px-4 py-3 bg-canvas border border-line rounded-xl text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                placeholder="Nhập tên của bạn"
                autoComplete="name"
                maxLength={80}
              />
            </div>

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
                  placeholder="Tối thiểu 8 ký tự"
                  autoComplete="new-password"
                  aria-describedby="password-hint"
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
              <p id="password-hint" className="mt-1.5 text-xs text-ink-3">
                Tối thiểu 8 ký tự
              </p>
            </div>

            {/* Confirm Password Field */}
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-ink mb-2">
                Xác nhận mật khẩu
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={isBusy}
                  className="w-full px-4 py-3 bg-canvas border border-line rounded-xl text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed pr-12"
                  placeholder="Nhập lại mật khẩu"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  disabled={isBusy}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-accent-text transition-colors disabled:opacity-50"
                  aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                >
                  {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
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

            {/* Success Message */}
            {successMessage && (
              <div
                className="bg-ok-bg border border-ok-text/30 text-ok-text px-4 py-3 rounded-xl text-sm"
                role="status"
                aria-live="polite"
              >
                {successMessage}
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
                  <span>Đang tạo tài khoản...</span>
                </>
              ) : (
                <>
                  <UserPlus size={20} />
                  <span>Đăng ký</span>
                </>
              )}
            </button>
          </form>

          {/* Login Link */}
          <div className="mt-6 text-center">
            <p className="text-sm text-ink-2">
              Đã có tài khoản?{' '}
              <Link
                href={`/login?next=${encodeURIComponent(redirectTo)}`}
                className="text-accent-text hover:text-accent-text font-medium hover:underline transition-colors"
              >
                Đăng nhập
              </Link>
            </p>
          </div>
        </div>

        {/* Footer Note */}
        <p className="text-center text-xs text-ink-3 mt-6">
          Bằng việc đăng ký, bạn đồng ý với các điều khoản sử dụng của EasyTOEIC
        </p>
      </div>
    </div>
  );
}
