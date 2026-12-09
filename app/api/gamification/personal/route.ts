import { NextResponse } from 'next/server';
import { personalPreviewAccess } from '@/features/gamification/server/previewAccess';
import type { PreviewLessonData } from '@/features/gamification/types';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store, max-age=0' };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const periods = new Set(['day', 'week', 'month', 'all']);
function failure(code: string, status: number) { return NextResponse.json({ error: code }, { status, headers }); }
function rpcFailure(error: { code?: string; message?: string }) {
  if (error.message?.includes('VERSION_CONFLICT') || error.code === '40001') return failure('VERSION_CONFLICT', 409);
  if (error.code === '42501') return failure('FORBIDDEN', 403);
  if (error.code === '22023' || error.code === '22P02') return failure('INVALID_INPUT', 400);
  return failure('UNAVAILABLE', 503);
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export async function GET(request: Request) {
  try {
    const access = await personalPreviewAccess();
    if (!access) return failure('FEATURE_UNAVAILABLE', 404);
    const params = new URL(request.url).searchParams;
    if (params.get('owner') !== access.userId) return failure('ACCOUNT_CHANGED', 409);
    const view = params.get('view') ?? 'overview';
    if (view === 'access') return NextResponse.json({ ownerId: access.userId, data: { enabled: true } }, { headers });
    const period = params.get('period') ?? 'week';
    const reference = params.get('reference');
    if (!['overview', 'badges', 'history', 'session', 'lesson', 'privacy', 'adjustments', 'admin', 'admin_access'].includes(view) || !periods.has(period)
      || (reference !== null && !uuid.test(reference)) || (view === 'session' && !reference)) return failure('INVALID_INPUT', 400);
    if (view === 'lesson') {
      const lesson: PreviewLessonData = { vocabularies: [], topics: [] };
      const topics = new Map<string, PreviewLessonData['topics'][number]>();
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await access.client.from('vocabularies')
          .select('id,user_id,topic_id,word,meaning,part_of_speech,phonetic_uk,phonetic_us,example,example_translation,synonyms,collocations,audio_url,note,created_at,progress:user_vocab_progress(status,review_count,last_reviewed_at,next_review_at,interval_hours,again_count),topic:topics(id,title,description,icon,category,collection_id)')
          .eq('user_id', access.userId).order('id').range(offset, offset + 999).abortSignal(request.signal);
        if (error) return rpcFailure(error);
        // Composite owner FKs make topic many-to-one; ungenerated client types infer an array.
        const rows = (data ?? []) as unknown as (PreviewLessonData['vocabularies'][number] & {
          progress?: Partial<PreviewLessonData['vocabularies'][number]> | Partial<PreviewLessonData['vocabularies'][number]>[] | null;
          topic?: PreviewLessonData['topics'][number] | null;
        })[];
        for (const row of rows) {
          const { progress, topic, ...vocabulary } = row;
          if (vocabulary.user_id !== access.userId) return failure('FORBIDDEN', 403);
          lesson.vocabularies.push({ ...vocabulary, ...((Array.isArray(progress) ? progress[0] : progress) ?? {}) });
          if (topic) topics.set(topic.id, topic);
        }
        if (rows.length < 1000) break;
      }
      lesson.topics = [...topics.values()];
      return NextResponse.json({ ownerId: access.userId, data: lesson }, { headers });
    }
    const subject = params.get('subject');
    if (view === 'admin' && (!subject || !uuid.test(subject))) return failure('INVALID_INPUT', 400);
    const { data, error } = view === 'privacy' ? await access.client.rpc('get_learning_privacy')
      : view === 'adjustments' ? await access.client.rpc('get_learning_adjustment_history')
      : view === 'admin_access' ? await access.client.rpc('has_learning_admin_access')
      : view === 'admin' ? await access.client.rpc('inspect_learning_account', { p_subject: subject })
      : await access.client.rpc('get_learning_progress', {
      p_view: view, p_reference: reference, p_period: period,
    });
    if (error) return rpcFailure(error);
    return NextResponse.json({ ownerId: access.userId, data }, { headers });
  } catch { return failure('UNAVAILABLE', 503); }
}

export async function POST(request: Request) {
  try {
    const access = await personalPreviewAccess();
    if (!access) return failure('FEATURE_UNAVAILABLE', 404);
    if (request.headers.get('origin') !== new URL(request.url).origin) return failure('FORBIDDEN', 403);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return failure('INVALID_INPUT', 400);
    if (Number(request.headers.get('content-length')) > 4096) return failure('INVALID_INPUT', 413);
    const text = await request.text();
    if (new TextEncoder().encode(text).length > 4096) return failure('INVALID_INPUT', 413);
    let body: unknown;
    try { body = JSON.parse(text); } catch { return failure('INVALID_INPUT', 400); }
    if (!record(body)) return failure('INVALID_INPUT', 400);
    if (body.ownerId !== access.userId) return failure('ACCOUNT_CHANGED', 409);
    let name: string; let args: Record<string, unknown>;
    if (['admin_preview', 'admin_apply'].includes(String(body.action)) && record(body.change)) {
      const c = body.change;
      if (typeof c.subjectId !== 'string' || !uuid.test(c.subjectId) || typeof c.objectId !== 'string' || !uuid.test(c.objectId)
        || !['receipt', 'time'].includes(String(c.objectKind)) || !['exclude', 'restore', 'add'].includes(String(c.action))
        || (c.action === 'add' && c.objectKind !== 'receipt') || typeof c.reason !== 'string'
        || c.reason.trim().length < 1 || c.reason.length > 1000) return failure('INVALID_INPUT', 400);
      args = { p_subject: c.subjectId, p_object_kind: c.objectKind, p_object_id: c.objectId, p_action: c.action, p_reason: c.reason.trim() };
      if (body.action === 'admin_apply') {
        if (!Number.isSafeInteger(body.expectedVersion) || (body.expectedVersion as number) < 0
          || typeof body.expectedFingerprint !== 'string' || !/^[0-9a-f]{32}$/.test(body.expectedFingerprint)
          || typeof body.requestKey !== 'string' || !uuid.test(body.requestKey)) return failure('INVALID_INPUT', 400);
        args.p_expected_version = body.expectedVersion; args.p_expected_fingerprint = body.expectedFingerprint; args.p_request_key = body.requestKey;
        name = 'apply_learning_adjustment';
      } else name = 'preview_learning_adjustment';
    } else if (body.action === 'goal' && record(body.change)) {
      const g = body.change;
      if (!['day', 'week'].includes(String(g.periodKind)) || !['active_minutes', 'new_words', 'learning_days'].includes(String(g.metric))
        || !Number.isSafeInteger(g.target) || (g.target as number) < 1 || !Number.isSafeInteger(g.expectedRevision)
        || (g.expectedRevision as number) < 0 || typeof g.repeatWeekly !== 'boolean'
        || !['set', 'cancel', 'stop_repeat'].includes(String(g.action))
        || (g.focus !== null && !['vocabulary', 'grammar', 'listening', 'reading'].includes(String(g.focus)))) return failure('INVALID_INPUT', 400);
      name = 'set_learning_goal'; args = { p_period_kind: g.periodKind, p_metric: g.metric, p_target: g.target,
        p_focus: g.focus, p_repeat_weekly: g.repeatWeekly, p_action: g.action, p_expected_revision: g.expectedRevision };
    } else if (body.action === 'privacy' && record(body.patch)
      && Number.isSafeInteger(body.expectedVersion) && (body.expectedVersion as number) >= 0) {
      if (Object.entries(body.patch).some(([key, value]) => key === 'autoShareTypes'
        ? !Array.isArray(value) || value.length > 12 || value.some(item => typeof item !== 'string' || item.length > 40)
        : !['leaderboard', 'hall', 'activity', 'profile'].includes(key) || typeof value !== 'boolean')) return failure('INVALID_INPUT', 400);
      name = 'set_learning_privacy'; args = { p_patch: body.patch, p_expected_privacy_version: body.expectedVersion };
    } else if (body.action === 'preferences' && record(body.patch)) {
      if (Object.keys(body.patch).some(key => !['selectedBadges', 'avatarFrame', 'titleLevel', 'celebrationEnabled',
        'reminderEnabled', 'reminderDays', 'reminderTime', 'reminderPaused'].includes(key))) return failure('INVALID_INPUT', 400);
      name = 'set_learning_preferences'; args = { p_patch: body.patch };
    } else if (body.action === 'pause' && typeof body.paused === 'boolean'
      && Number.isSafeInteger(body.expectedVersion) && (body.expectedVersion as number) >= 0) {
      name = 'set_study_pause'; args = { p_paused: body.paused, p_expected_control_version: body.expectedVersion };
    } else if (body.action === 'feedback' && ['overview', 'results'].includes(String(body.context))) {
      if (body.context === 'results' && (typeof body.reference !== 'string' || !uuid.test(body.reference))) return failure('INVALID_INPUT', 400);
      name = 'claim_learning_feedback'; args = { p_context: body.context, p_reference: body.context === 'results' ? body.reference : null };
    } else return failure('INVALID_INPUT', 400);
    const { data, error } = await access.client.rpc(name, args);
    if (error) return rpcFailure(error);
    return NextResponse.json({ ownerId: access.userId, data: data ?? null }, { headers });
  } catch { return failure('UNAVAILABLE', 503); }
}
