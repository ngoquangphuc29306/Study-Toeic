import { badgeResponse, feedbackResponse, personalProgressResponse, sessionResultResponse, validGoal } from './gamificationService';
import type { GoalChange, LearningAdjustmentChange, LearningAdjustmentPreview, LearningAdjustment, LearningAdminInspection, LearningHistoryPage, LearningPreferencesPatch, LearningPrivacy, LearningPrivacyPatch, PreviewLessonData, ProgressPeriod } from '../types';

export class PersonalPreviewAccessError extends Error {}
export class PersonalPreviewRequestError extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}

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
      if (result.error === 'VERSION_CONFLICT') throw new PersonalPreviewRequestError('VERSION_CONFLICT', 'Dữ liệu đã thay đổi ở phiên khác. Lựa chọn của bạn vẫn được giữ; hãy tải lại trước khi lưu.');
      throw new PersonalPreviewRequestError(String(result.error), 'Chưa thể cập nhật dữ liệu. Lựa chọn của bạn vẫn được giữ.');
    }
    if (result.ownerId !== ownerId) throw new PersonalPreviewAccessError('Tài khoản đã thay đổi.');
    return result.data;
  }
  return {
    async adjustments(signal?: AbortSignal): Promise<LearningAdjustment[]> {
      const data = await request({ view: 'adjustments' }, undefined, signal);
      if (!Array.isArray(data)) throw new Error('Lịch sử hiệu chỉnh không hợp lệ.');
      return data.map(item => {
        if (!item || typeof item.id !== 'string' || typeof item.reason !== 'string' || typeof item.object_kind !== 'string'
          || typeof item.object_key !== 'string' || typeof item.created_at !== 'string'
          || !item.before_state || typeof item.before_state !== 'object' || !item.after_state || typeof item.after_state !== 'object')
          throw new Error('Lịch sử hiệu chỉnh không hợp lệ.');
        return { id: item.id, reason: item.reason, objectKind: item.object_kind, objectId: item.object_key,
          createdAt: item.created_at, before: item.before_state, after: item.after_state };
      });
    },
    async inspect(subject: string, signal?: AbortSignal): Promise<LearningAdminInspection> {
      const data = await request({ view: 'admin', subject }, undefined, signal) as LearningAdminInspection | null;
      if (!data || data.subjectId !== subject || !Array.isArray(data.receipts) || !Array.isArray(data.adjustments)
        || !Array.isArray(data.time) || !Array.isArray(data.ledger) || (data.summary !== null
          && (!Number.isSafeInteger(data.summary?.sourceVersion) || !Number.isSafeInteger(data.summary?.totalXp))))
        throw new Error('Dữ liệu quản trị không hợp lệ.');
      return data;
    },
    async previewAdjustment(change: LearningAdjustmentChange): Promise<LearningAdjustmentPreview> {
      const data = await request({}, { action: 'admin_preview', change }) as LearningAdjustmentPreview | null;
      if (!data || !Number.isSafeInteger(data.expectedVersion) || data.expectedVersion < 0
        || typeof data.expectedFingerprint !== 'string' || !/^[0-9a-f]{32}$/.test(data.expectedFingerprint)
        || data.subjectId !== change.subjectId || data.objectId !== change.objectId || data.objectKind !== change.objectKind
        || data.action !== change.action || data.reason !== change.reason.trim() || !data.before || !data.after)
        throw new Error('Bản xem trước không hợp lệ.');
      return data;
    },
    async applyAdjustment(change: LearningAdjustmentChange, expectedVersion: number, requestKey: string, expectedFingerprint: string) {
      const data = await request({}, { action: 'admin_apply', change, expectedVersion, expectedFingerprint, requestKey }) as { adjustmentId?: unknown } | null;
      if (!data || typeof data.adjustmentId !== 'string') throw new Error('Chưa xác nhận được hiệu chỉnh. Hãy kiểm tra lại bằng cùng mã yêu cầu.');
      return data;
    },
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
