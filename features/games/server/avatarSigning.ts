import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { createAvatarThumbnail } from '@/lib/profile/avatarThumbnail';

// Mirrors lib/profile/avatarValidation.ts's buildAvatarPath format exactly —
// only ever sign paths that could plausibly be a real avatar object.
const AVATAR_PATH_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\/avatar(?:-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?\.(jpg|jpeg|png|webp)$/i;
const thumbnails = new Map<string, { path: string; expires: number }>();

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
  const bucket = admin.storage.from('avatars');
  const displayPaths: string[] = [];
  // Four concurrent resizes bound CPU/memory even for a full 50-player board.
  for (let offset = 0; offset < unique.length; offset += 4) {
    const batch = await Promise.all(unique.slice(offset, offset + 4).map(async path => {
      try {
        const cacheKey = `${url}:${path}`;
        const cached = thumbnails.get(cacheKey);
        if (cached && cached.expires > Date.now()) return cached.path;
        const { data: info, error: infoError } = await bucket.info(path);
        if (infoError || !info || !info.version || (info.size ?? 0) > 2 * 1024 * 1024) return path;
        const revision = createHash('sha256').update(`${path}:${info.version}`).digest('hex').slice(0, 24);
        const thumb = `${path.split('/')[0]}/thumbs/${revision}.webp`;
        const { data: existing } = await bucket.info(thumb);
        if (!existing) {
          const { data: original, error: downloadError } = await bucket.download(path);
          if (downloadError || !original || original.size > 2 * 1024 * 1024) return path;
          const bytes = await createAvatarThumbnail(Buffer.from(await original.arrayBuffer()));
          const { error: uploadError } = await bucket.upload(thumb, bytes, { contentType: 'image/webp', cacheControl: '31536000', upsert: false });
          if (uploadError && uploadError.message !== 'The resource already exists') return path;
        }
        if (thumbnails.size >= 500) thumbnails.delete(thumbnails.keys().next().value!);
        thumbnails.set(cacheKey, { path: thumb, expires: Date.now() + 5 * 60000 });
        return thumb;
      } catch { return path; }
    }));
    displayPaths.push(...batch);
  }
  const { data, error } = await bucket.createSignedUrls(displayPaths, 3600);
  if (error || !data) return {};

  const map: Record<string, string> = {};
  for (const [index, path] of unique.entries()) {
    const entry = data.find(e => e.path === displayPaths[index]);
    if (entry?.signedUrl && !entry.error) map[path] = entry.signedUrl;
  }
  return map;
}
