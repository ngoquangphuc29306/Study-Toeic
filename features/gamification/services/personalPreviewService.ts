import { badgeResponse, feedbackResponse, personalProgressResponse, sessionResultResponse, validGoal } from './gamificationService';
import type { GoalChange, LearningHistoryPage, LearningPreferencesPatch, LearningPrivacy, LearningPrivacyPatch, PreviewLessonData, ProgressPeriod } from '../types';

export class PersonalPreviewAccessError extends Error {}

function privacyResponse(value: unknown): LearningPrivacy {
  const data = value as LearningPrivacy | null;
  if (!data || !Number.isSafeInteger(data.version) || data.version < 0
    || [data.leaderboard, data.hall, data.activity, data.profile].some(flag => typeof flag !== 'boolean')
    || !Array.isArray(data.autoShareTypes) || data.autoShareTypes.some(type => typeof type !== 'string'))
    throw new Error('Phản hồi quyền công khai không hợp lệ.');
  return data;
}

/** This transport can call only the account-gated API, never source learning RPCs. */
export function createPersonalPreviewService(ownerId: string, fetcher: typeof fetch = fetch) {
  async function request(params: Record<string, string>, body?: Record<string, unknown>, signal?: AbortSignal) {
    const query = new URLSearchParams({ owner: ownerId, ...params });
    const response = await fetcher(`/api/gamification/personal?${query}`, {
      method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', signal,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ownerId }) } : {}),
    });
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object') throw new Error('Phản hồi học tập không hợp lệ.');
    const result = payload as { ownerId?: unknown; data?: unknown; error?: unknown };
    if (!response.ok) {
      if (['FEATURE_UNAVAILABLE', 'ACCOUNT_CHANGED', 'FORBIDDEN'].includes(String(result.error)))
        throw new PersonalPreviewAccessError('Quyền truy cập hoặc tài khoản đã thay đổi. Hãy quay lại trang học.');
      if (result.error === 'VERSION_CONFLICT') throw new Error('Dữ liệu đã thay đổi ở phiên khác. Lựa chọn của bạn vẫn được giữ; hãy tải lại trước khi lưu.');
      throw new Error('Chưa thể cập nhật dữ liệu. Lựa chọn của bạn vẫn được giữ.');
    }
    if (result.ownerId !== ownerId) throw new PersonalPreviewAccessError('Tài khoản đã thay đổi.');
    return result.data;
  }
  return {
    async privacy(signal?: AbortSignal) { return privacyResponse(await request({ view: 'privacy' }, undefined, signal)); },
    async setPrivacy(patch: LearningPrivacyPatch, expectedVersion: number) {
      return privacyResponse(await request({}, { action: 'privacy', patch, expectedVersion }));
    },
    async lesson(signal?: AbortSignal): Promise<PreviewLessonData> {
      const data = await request({ view: 'lesson' }, undefined, signal) as PreviewLessonData | null;
      if (!data || !Array.isArray(data.vocabularies) || !Array.isArray(data.topics)
        || data.vocabularies.some(word => word.user_id !== ownerId || typeof word.id !== 'string'
          || typeof word.word !== 'string' || typeof word.meaning !== 'string')) throw new Error('Dữ liệu bài học không hợp lệ.');
      return data;
    },
    async progress(period: ProgressPeriod, signal?: AbortSignal) {
      return personalProgressResponse(await request({ view: 'overview', period }, undefined, signal), period);
    },
    async badges(signal?: AbortSignal) { return badgeResponse(await request({ view: 'badges' }, undefined, signal)); },
    async goal(change: GoalChange) {
      const data = await request({}, { action: 'goal', change });
      if (!validGoal(data)) throw new Error('Phản hồi mục tiêu không hợp lệ.');
      return data;
    },
    async preferences(patch: LearningPreferencesPatch) { return badgeResponse(await request({}, { action: 'preferences', patch })); },
    async pause(paused: boolean, expectedVersion: number) { await request({}, { action: 'pause', paused, expectedVersion }); },
    async feedback(context: 'overview' | 'results', reference: string | null = null) {
      return feedbackResponse(await request({}, { action: 'feedback', context, reference }));
    },
    async activity(reference: string, signal?: AbortSignal) {
      return sessionResultResponse(await request({ view: 'session', reference }, undefined, signal), reference);
    },
    async history(cursor?: string | null, signal?: AbortSignal): Promise<LearningHistoryPage> {
      const data = await request({ view: 'history', ...(cursor ? { reference: cursor } : {}) }, undefined, signal);
      if (!data || typeof data !== 'object') throw new Error('Phản hồi lịch sử không hợp lệ.');
      const page = data as { items?: unknown; nextCursor?: unknown };
      if (!Array.isArray(page.items) || (page.nextCursor !== null && typeof page.nextCursor !== 'string'))
        throw new Error('Phản hồi lịch sử không hợp lệ.');
      const items = page.items.map((raw: unknown) => {
        if (!raw || typeof raw !== 'object') throw new Error('Phản hồi lịch sử không hợp lệ.');
        const item = raw as Record<string, unknown>;
        if (typeof item.id !== 'string' || !['level', 'badge'].includes(String(item.kind))
          || typeof item.group_code !== 'string' || !Number.isSafeInteger(item.milestone) || (item.milestone as number) < 1
          || typeof item.achieved_at !== 'string' || !Number.isFinite(Date.parse(item.achieved_at))
          || !['valid', 'excluded'].includes(String(item.validity))) throw new Error('Phản hồi lịch sử không hợp lệ.');
        return { id: item.id, kind: item.kind as 'level' | 'badge', groupCode: item.group_code,
          milestone: item.milestone as number, achievedAt: item.achieved_at, validity: item.validity as 'valid' | 'excluded' };
      });
      return { items, nextCursor: page.nextCursor as string | null };
    },
  };
}
