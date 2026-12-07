import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Mirrors lib/profile/avatarValidation.ts's buildAvatarPath format exactly —
// only ever sign paths that could plausibly be a real avatar object.
const AVATAR_PATH_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\/avatar\.(jpg|jpeg|png|webp)$/i;

/**
 * Batch-signs avatar Storage paths using the service-role key.
 *
 * The `avatars` bucket is private with RLS limiting SELECT to each user's
 * own folder, so a regular user's client can only ever sign their own
 * avatar — not another player's shown on a leaderboard, lobby roster, etc.
 * This runs server-side with the admin client to sign paths the caller
 * couldn't otherwise read, after validating each one matches the exact
 * `<user-id>/avatar.<ext>` format so it can't be used to sign arbitrary
 * Storage objects outside that shape.
 */
export async function signAvatarPaths(
  paths: readonly (string | null | undefined)[],
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => typeof p === 'string' && AVATAR_PATH_PATTERN.test(p)))];
  if (unique.length === 0) return {};

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return {};

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.storage.from('avatars').createSignedUrls(unique, 3600);
  if (error || !data) return {};

  const map: Record<string, string> = {};
  for (const entry of data) {
    if (entry.path && entry.signedUrl && !entry.error) map[entry.path] = entry.signedUrl;
  }
  return map;
}
