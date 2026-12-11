'use client';

import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getSafeRedirectPath } from '@/lib/auth/safe-redirect';

interface GoogleSignInButtonProps {
  next?: string;
  disabled?: boolean;
  onPendingChange?: (pending: boolean) => void;
}

export function GoogleSignInButton({ next, disabled = false, onPendingChange }: GoogleSignInButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const handleSignIn = async () => {
    if (disabled || inFlight.current) return;
    inFlight.current = true;
    setIsPending(true);
    setError(null);
    onPendingChange?.(true);

    try {
      const callback = new URL('/auth/callback', window.location.origin);
      callback.searchParams.set('next', getSafeRedirectPath(next));
      const { data, error: authError } = await createClient().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: callback.toString() },
      });

      if (authError || !data.url) throw new Error('Google sign-in unavailable');
      // The SSR browser client navigates to Google. Stay pending until unload.
    } catch {
      setError('Không thể kết nối với Google. Vui lòng thử lại.');
      inFlight.current = false;
      setIsPending(false);
      onPendingChange?.(false);
    }
  };

  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={handleSignIn}
        disabled={disabled || isPending}
        aria-busy={isPending}
        className="w-full flex items-center justify-center gap-3 rounded-full border border-line bg-surface px-5 py-3 font-medium text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? (
          <span aria-hidden="true" className="h-5 w-5 rounded-full border-2 border-line border-t-ink motion-safe:animate-spin" />
        ) : (
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
            <path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.41h11a9.4 9.4 0 0 1-4.08 6.18v5.14h6.62c3.87-3.57 6.07-8.83 6.07-14.81Z" />
            <path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.95l-6.62-5.14c-1.83 1.23-4.17 1.98-6.89 1.98-5.32 0-9.83-3.59-11.44-8.43H5.73v5.3A20 20 0 0 0 24 44Z" />
            <path fill="#FBBC05" d="M12.56 27.46A12 12 0 0 1 11.93 24c0-1.2.22-2.37.63-3.46v-5.3H5.73A20 20 0 0 0 4 24c0 3.23.77 6.29 2.13 9l6.43-5.54Z" />
            <path fill="#EA4335" d="M24 12.11c3 0 5.68 1.03 7.81 3.05l5.86-5.86C34.12 5.99 29.51 4 24 4A20 20 0 0 0 5.73 15.24l6.83 5.3c1.61-4.84 6.12-8.43 11.44-8.43Z" />
          </svg>
        )}
        <span>{isPending ? 'Đang chuyển đến Google...' : 'Tiếp tục với Google'}</span>
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-rose-fg">{error}</p>}
      <div className="mt-6 flex items-center gap-3 text-xs text-ink-3">
        <span className="h-px flex-1 bg-line" />
        <span>hoặc dùng email</span>
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
