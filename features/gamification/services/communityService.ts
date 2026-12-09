import type { CommunityPerson, LearningActivityData, LearningHallData, LearningLeaderboardData, LearningPublicCard,
  LearningPublicProfileData, LearningSharePreviewData, LearningShareSourcesData, RankingCriterion } from '../communityTypes';
import type { ProgressPeriod } from '../types';
import { PersonalPreviewAccessError, PersonalPreviewRequestError } from './personalPreviewService';

const number = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const text = (value: unknown) => typeof value === 'string' && value.length <= 500;
const date = (value: unknown) => text(value) && Number.isFinite(Date.parse(value as string));
const cursor = (value: unknown) => value === null || (typeof value === 'string' && /^\d{1,7}$/.test(value));
const person = (value: CommunityPerson) => value && text(value.userId) && text(value.displayName) && number(value.level)
  && (value.avatarUrl === null || (typeof value.avatarUrl === 'string' && value.avatarUrl.startsWith('/api/gamification/avatar?')));
const card = (value: LearningPublicCard) => value && text(value.id) && person(value.person) && text(value.group)
  && (value.milestone === null || number(value.milestone)) && (value.value === null || number(value.value))
  && text(value.unit) && date(value.achievedAt) && date(value.publishedAt) && date(value.asOf) && typeof value.isMine === 'boolean'
  && ['milestone', 'session', 'honor'].includes(value.kind) && [null, 'week', 'month', 'all'].includes(value.period)
  && (value.recordState === undefined || ['current', 'past'].includes(value.recordState));
const cards = (value: LearningPublicCard[]) => Array.isArray(value) && value.length <= 1000 && value.every(card);
function checked<T>(value: unknown, check: (data: T) => boolean): T {
  if (!value || typeof value !== 'object' || !check(value as T)) throw new Error('Phản hồi cộng đồng không hợp lệ. Hãy tải lại.');
  return value as T;
}
const sourceKind = (value: unknown) => ['achievement', 'goal', 'session', 'entry', 'record'].includes(String(value));
export function createCommunityService(ownerId: string, fetcher: typeof fetch = fetch) {
  async function request(params: Record<string, string>, signal?: AbortSignal, body?: Record<string, unknown>) {
    const response = await fetcher(`/api/gamification/community?${new URLSearchParams({ owner: ownerId, ...params })}`, {
      method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', signal,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ownerId }) } : {}),
    });
    const result = await response.json() as { ownerId?: unknown; data?: unknown; error?: unknown } | null;
    if (!result || typeof result !== 'object') throw new Error('Phản hồi cộng đồng không hợp lệ.');
    if (!response.ok) {
      const code = String(result.error);
      if (['FEATURE_UNAVAILABLE', 'ACCOUNT_CHANGED', 'FORBIDDEN'].includes(code)) throw new PersonalPreviewAccessError('Quyền truy cập đã thay đổi.');
      throw new PersonalPreviewRequestError(code, code === 'NOT_PUBLIC' ? 'Nội dung đang ở chế độ riêng tư hoặc đã được thu hồi.'
        : ['SOURCE_CHANGED', 'VERSION_CONFLICT'].includes(code) ? 'Thành tích hoặc quyền chia sẻ đã thay đổi. Hãy tải lại bản xem trước.'
        : 'Chưa thể tải hoặc cập nhật cộng đồng. Hãy thử lại.');
    }
    if (result.ownerId !== ownerId) throw new PersonalPreviewAccessError('Tài khoản đã thay đổi.');
    return result.data;
  }
  return {
    async leaderboard(criterion: RankingCriterion, period: ProgressPeriod, generation?: number, offset = '0', signal?: AbortSignal) {
      return checked<LearningLeaderboardData>(await request({ view: 'leaderboard', criterion, period, cursor: offset,
        ...(generation ? { generation: String(generation) } : {}) }, signal), data => {
        const entry = (item: LearningLeaderboardData['top'][number]) => person(item) && text(item.entryId) && number(item.value)
          && number(item.rank) && (item.delta === null || Number.isSafeInteger(item.delta));
        return ['ready', 'updating'].includes(data.status) && data.criterion === criterion && data.period === period && number(data.generation)
          && (data.asOf === null || date(data.asOf)) && typeof data.participating === 'boolean' && cursor(data.nextCursor)
          && [data.top, data.entries, data.nearby].every(list => Array.isArray(list) && list.length <= 10000 && list.every(entry))
          && (data.me === null || entry(data.me));
      });
    },
    async hall(period: ProgressPeriod, group: string, offset = '0', signal?: AbortSignal) {
      return checked<LearningHallData>(await request({ view: 'hall', period: period === 'day' ? 'week' : period, group, cursor: offset }, signal),
        data => date(data.asOf) && cards(data.leaders) && cards(data.journeys) && cards(data.records) && cursor(data.nextCursor));
    },
    async activity(offset = '0', signal?: AbortSignal) {
      return checked<LearningActivityData>(await request({ view: 'activity', cursor: offset }, signal), data => date(data.asOf) && cards(data.items) && cursor(data.nextCursor));
    },
    async profile(signal?: AbortSignal) {
      return checked<LearningPublicProfileData>(await request({ view: 'profile', subject: ownerId }, signal), data => person(data.person)
        && Array.isArray(data.badges) && data.badges.length <= 3 && data.badges.every(item => text(item.group) && number(item.milestone))
        && [null, 5, 20, 50, 100].includes(data.avatarFrame) && [null, 5, 20, 50, 100].includes(data.titleLevel));
    },
    async sources(surface: 'feed' | 'hall', offset = '0', signal?: AbortSignal) {
      return checked<LearningShareSourcesData>(await request({ view: 'sources', surface, cursor: offset }, signal), data => cursor(data.nextCursor)
        && Array.isArray(data.items) && data.items.length <= 100 && data.items.every(item => text(item.sourceRef) && sourceKind(item.sourceKind)
          && text(item.group) && date(item.achievedAt) && (item.milestone === null || number(item.milestone)) && (item.value === null || number(item.value))
          && text(item.unit) && typeof item.published === 'boolean' && typeof item.revoked === 'boolean' && (item.blocked === null || text(item.blocked))));
    },
    async preview(surface: 'feed' | 'hall', kind: LearningSharePreviewData['sourceKind'], reference: string, signal?: AbortSignal) {
      return checked<LearningSharePreviewData>(await request({ view: 'preview', surface, kind, reference }, signal), data => data.sourceRef === reference
        && data.sourceKind === kind && data.surface === surface && number(data.sourceRevision) && number(data.privacyVersion)
        && typeof data.sensitive === 'boolean' && card(data.card));
    },
    async share(reference: string, signal?: AbortSignal) { return checked<LearningPublicCard>(await request({ view: 'share', reference }, signal), card); },
    async publish(preview: LearningSharePreviewData) {
      return checked<LearningPublicCard>(await request({}, undefined, { action: 'publish', surface: preview.surface,
        sourceKind: preview.sourceKind, sourceRef: preview.sourceRef, sourceRevision: preview.sourceRevision,
        privacyVersion: preview.privacyVersion, sensitiveConfirmed: true }), card);
    },
    async revoke(reference: string, group = false) { await request({}, undefined, { action: 'revoke', reference, group }); },
  };
}
