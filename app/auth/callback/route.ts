/**
 * Auth Callback Route Handler
 *
 * Handles the OAuth callback and email confirmation redirects from Supabase.
 * Exchanges the auth code for a session and sets cookies.
 *
 * This route is required for:
 * - Email confirmation links
 * - Google OAuth sign-in and sign-up
 *
 * Security:
 * - Validates the code parameter
 * - Only allows internal relative redirects
 * - Returns to login with a safe retry destination on error
 */

import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import { getSafeRedirectPath } from '@/lib/auth/safe-redirect';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = getSafeRedirectPath(requestUrl.searchParams.get('next'));
  const providerError = requestUrl.searchParams.get('error');

  const failureUrl = new URL('/login', request.url);
  failureUrl.searchParams.set('next', next);
  failureUrl.searchParams.set('error', providerError === 'access_denied' ? 'oauth_cancelled' : 'callback_failed');

  if (providerError) {
    return NextResponse.redirect(failureUrl);
  }

  if (code) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        return NextResponse.redirect(new URL(next, request.url));
      }
    } catch {
      // Network failures should allow a fresh sign-in attempt as well.
    }
  }

  // Return the user to an error page with instructions
  return NextResponse.redirect(failureUrl);
}
