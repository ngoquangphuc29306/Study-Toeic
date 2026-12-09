import 'server-only';

/** Server-only rollout gate; an empty or malformed list never enables preview. */
export async function personalPreviewAccess() {
  const ids = new Set((process.env.GAMIFICATION_PREVIEW_USER_IDS ?? '').split(',')
    .map(value => value.trim().toLowerCase())
    .filter(value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)));
  if (!ids.size) return null;
  const { createClient } = await import('@/lib/supabase/server');
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || !ids.has(data.user.id)) return null;
  return { client, userId: data.user.id };
}
