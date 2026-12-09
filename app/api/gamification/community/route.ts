import { NextResponse } from 'next/server';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store, max-age=0', Vary: 'Cookie' };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sourceKinds = ['achievement', 'goal', 'session', 'entry', 'record'];
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });
function failed(error: { code?: string }) {
  if (error.code === '42501' || error.code === 'P0002') return fail('NOT_PUBLIC', 403);
  if (error.code === '40001') return fail('VERSION_CONFLICT', 409);
  if (error.code === '55000') return fail('SOURCE_CHANGED', 409);
  if (error.code === '22023' || error.code === '22P02') return fail('INVALID_INPUT', 400);
  return fail(error.code === 'PGRST202' ? 'FEATURE_PENDING' : 'UNAVAILABLE', 503);
}
function integer(value: string | null, fallback: number, maximum: number) {
  if (value === null) return fallback;
  const number = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(number) && number <= maximum ? number : NaN;
}
export async function GET(request: Request) {
  try {
    const access = await personalPreviewAccess();
    if (!access) return fail('FEATURE_UNAVAILABLE', 404);
    const params = new URL(request.url).searchParams;
    if (params.get('owner') !== access.userId) return fail('ACCOUNT_CHANGED', 409);
    const view = params.get('view') ?? 'leaderboard';
    const criterion = params.get('criterion') ?? 'xp', period = params.get('period') ?? 'week';
    const surface = params.get('surface') ?? 'feed', reference = params.get('reference');
    const cursor = integer(params.get('cursor'), 0, 1000000);
    const generation = params.has('generation') ? integer(params.get('generation'), 0, Number.MAX_SAFE_INTEGER) : null;
    if (!Number.isFinite(cursor) || (generation !== null && (!Number.isFinite(generation) || generation < 1))) return fail('INVALID_INPUT', 400);
    let name: string; let args: Record<string, unknown>;
    if (view === 'leaderboard' && ['xp', 'time', 'regularity'].includes(criterion) && ['day', 'week', 'month', 'all'].includes(period)) {
      name = 'get_learning_leaderboard'; args = { p_criterion: criterion, p_period: period, p_generation: generation, p_cursor: cursor };
    } else if (view === 'hall' && ['week', 'month', 'all'].includes(period)
      && ['all', 'recall', 'repair', 'weekly_goals', 'streak_rhythm', 'level_journey'].includes(params.get('group') ?? 'all')) {
      name = 'get_learning_hall'; args = { p_period: period, p_group: params.get('group') ?? 'all', p_cursor: cursor };
    } else if (view === 'activity') { name = 'get_learning_activity'; args = { p_cursor: cursor }; }
    else if (view === 'profile' && uuid.test(params.get('subject') ?? '')) {
      name = 'get_learning_profile'; args = { p_user: params.get('subject') };
    } else if (view === 'share' && reference && uuid.test(reference)) {
      name = 'get_learning_share'; args = { p_share: reference };
    } else if (view === 'sources' && ['feed', 'hall'].includes(surface)) {
      name = 'get_learning_share_sources'; args = { p_surface: surface, p_cursor: cursor };
    } else if (view === 'preview' && ['feed', 'hall'].includes(surface) && reference && uuid.test(reference)
      && sourceKinds.includes(params.get('kind') ?? '')) {
      name = 'preview_learning_share'; args = { p_surface: surface, p_source_kind: params.get('kind'), p_source_ref: reference };
    } else return fail('INVALID_INPUT', 400);
    const { data, error } = await access.client.rpc(name, args);
    if (error) return failed(error);
    return NextResponse.json({ ownerId: access.userId, data }, { headers });
  } catch { return fail('UNAVAILABLE', 503); }
}
export async function POST(request: Request) {
  try {
    const access = await personalPreviewAccess();
    if (!access) return fail('FEATURE_UNAVAILABLE', 404);
    if (request.headers.get('origin') !== new URL(request.url).origin) return fail('FORBIDDEN', 403);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('INVALID_INPUT', 400);
    if (Number(request.headers.get('content-length')) > 4096) return fail('INVALID_INPUT', 413);
    const text = await request.text();
    if (new TextEncoder().encode(text).length > 4096) return fail('INVALID_INPUT', 413);
    let body: Record<string, unknown>;
    try { body = JSON.parse(text); } catch { return fail('INVALID_INPUT', 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('INVALID_INPUT', 400);
    if (body.ownerId !== access.userId) return fail('ACCOUNT_CHANGED', 409);
    let name: string; let args: Record<string, unknown>;
    if (body.action === 'publish') {
      if (Object.keys(body).some(key => !['ownerId', 'action', 'surface', 'sourceKind', 'sourceRef', 'sourceRevision', 'privacyVersion', 'sensitiveConfirmed'].includes(key))
        || !['feed', 'hall'].includes(String(body.surface)) || !sourceKinds.includes(String(body.sourceKind))
        || typeof body.sourceRef !== 'string' || !uuid.test(body.sourceRef)
        || !Number.isSafeInteger(body.sourceRevision) || (body.sourceRevision as number) < 0
        || !Number.isSafeInteger(body.privacyVersion) || (body.privacyVersion as number) < 0
        || typeof body.sensitiveConfirmed !== 'boolean') return fail('INVALID_INPUT', 400);
      name = 'publish_learning_share'; args = { p_surface: body.surface, p_source_kind: body.sourceKind, p_source_ref: body.sourceRef,
        p_source_revision: body.sourceRevision, p_privacy_version: body.privacyVersion, p_sensitive_confirmed: body.sensitiveConfirmed };
    } else if (body.action === 'revoke' && typeof body.reference === 'string' && uuid.test(body.reference)
      && (body.group === undefined || typeof body.group === 'boolean')
      && Object.keys(body).every(key => ['ownerId', 'action', 'reference', 'group'].includes(key))) {
      name = 'revoke_learning_share'; args = { p_share: body.reference, p_group: body.group ?? false };
    } else return fail('INVALID_INPUT', 400);
    const { data, error } = await access.client.rpc(name, args);
    if (error) return failed(error);
    return NextResponse.json({ ownerId: access.userId, data: data ?? null }, { headers });
  } catch { return fail('UNAVAILABLE', 503); }
}
