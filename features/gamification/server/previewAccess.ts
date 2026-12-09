import 'server-only';

/** Server-only rollout gate; broad access requires an explicit deployment switch. */
export async function personalPreviewAccess() {
  const enabled = process.env.GAMIFICATION_ENABLED === 'true';
  const ids = new Set((process.env.GAMIFICATION_PREVIEW_USER_IDS ?? '').split(',')
    .map(value => value.trim().toLowerCase())
    .filter(value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)));
  if (!enabled && !ids.size) return null;
  const { createClient } = await import('@/lib/supabase/server');
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || (!enabled && !ids.has(data.user.id))) return null;
  if (enabled) {
    const admission = await client.rpc('activate_learning_account');
    if (admission.error) throw new Error('Learning admission unavailable');
    if (admission.data?.status !== 'ready') return null;
  }
  return { client, userId: data.user.id };
}
