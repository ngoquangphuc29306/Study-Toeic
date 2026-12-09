import { createClient } from '@supabase/supabase-js';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store, max-age=0', Vary: 'Cookie', 'X-Content-Type-Options': 'nosniff' };
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const pathPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\/avatar(?:-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?\.(jpg|jpeg|png|webp)$/i;
export async function GET(request: Request) {
  const fail = (status = 404) => new Response(null, { status, headers });
  try {
    if (!await personalPreviewAccess()) return fail();
    const params = new URL(request.url).searchParams;
    const user = params.get('user'), surface = params.get('surface'), reference = params.get('reference');
    if (!user || !uuid.test(user) || !surface || !['profile', 'leaderboard', 'feed', 'hall'].includes(surface)
      || (reference !== null && !uuid.test(reference)) || (surface !== 'profile' && !reference)) return fail();
    const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return fail(503);
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const args = { p_user: user, p_surface: surface, p_reference: reference };
    const first = await admin.rpc('resolve_learning_avatar', args);
    const path: unknown = first.data;
    if (first.error || typeof path !== 'string' || !pathPattern.test(path) || !path.startsWith(`${user}/`)) return fail();
    const { data, error } = await admin.storage.from('avatars').download(path);
    if (error || !data || data.size > 2097152 || !['image/jpeg', 'image/png', 'image/webp'].includes(data.type)) return fail();
    const current = await admin.rpc('resolve_learning_avatar', args);
    if (current.error || current.data !== path) return fail();
    return new Response(data, { headers: { ...headers, 'Content-Type': data.type, 'Content-Disposition': 'inline' } });
  } catch { return fail(503); }
}
