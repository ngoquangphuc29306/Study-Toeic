# Google authentication

## Intent and scope

Make registration and returning sign-in convenient: choose Google and start learning without entering a name or creating a password. The user selected adding Google alongside the existing email/password flow and asked to proceed.

## Approaches

- Selected: Google OAuth through the existing Supabase SSR client, alongside email/password. Reuses sessions, user IDs, RLS and the callback route.
- Google-only: simpler screen, but removes an existing sign-in option and requires a separate transition for existing learners. Rejected.

## Behavior

Both login and signup show `Tiếp tục với Google` above the existing form, separated by `hoặc dùng email`. Google signup and login use the same flow. No additional onboarding form is introduced. The initial name falls back from `display_name` to Google's `full_name` or `name`, trimmed and limited to the profile column's 80-character limit. Existing profiles are never overwritten. Avatar import is outside this change; existing avatar upload remains available.

Flow: login/signup → Google account selection/consent → Supabase → `/auth/callback` → safe requested internal path, default `/app`.

Supabase manages identity linking for matching verified emails. The app must not create a parallel user, merge arbitrary accounts, or copy progress between IDs. Validate existing verified email + Google login against the hosted project before rollout. Different emails remain different accounts.

## Implementation decisions

Use the existing browser client from `@supabase/ssr` for PKCE. A shared Google button prevents repeated clicks, disables the email flow during Google navigation, and reports startup failures without exposing provider errors. Cancellation and callback failures return to login with a Vietnamese message and preserve a sanitized destination. Reuse `getSafeRedirectPath` in the callback, with origin-safe validation on all destination paths. Preserve query parameters through protected-route redirects and between auth screens.

## Constraints and verification

No new authentication service, dependencies or database migration. Google client secret belongs only in Supabase provider settings, never in public app variables. Configure Google Cloud web OAuth credentials, Supabase provider and callback allowlists before a real sign-in can work. Automated checks cover startup failure, repeated clicks, callback success/failure and unsafe redirects, plus profile name fallback. A real Google account must verify hosted signup, returning login and same-email identity reuse.
