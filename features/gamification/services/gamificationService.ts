import { createClient } from '@/lib/supabase/client';
import type { BadgeCollectionData, GoalChange, LearningFeedback, LearningGoal, LearningPreferencesPatch, LearningSessionKind, LearningSessionResult, PersonalProgressData, ProgressPeriod, SessionResult } from '../types';

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function goalError(message?: string): Error {
  return new Error(message?.includes('VERSION_CONFLICT')
    ? 'Mục tiêu đã thay đổi ở phiên khác. Hãy tải lại trước khi lưu.'
    : 'Chưa thể lưu mục tiêu. Lựa chọn của bạn vẫn được giữ.');
}

export function validGoal(value: unknown): value is LearningGoal {
  if (!value || typeof value !== 'object') return false;
  const goal = value as LearningGoal;
  return typeof goal.id === 'string' && ['day', 'week'].includes(goal.periodKind)
    && ['active_minutes', 'new_words', 'learning_days'].includes(goal.metric)
    && isCount(goal.target) && goal.target > 0 && isCount(goal.revision) && goal.revision > 0
    && ['active', 'orientation', 'cancelled'].includes(goal.status)
    && (goal.progress === null || isCount(goal.progress)) && typeof goal.pending === 'boolean';
}

export async function setLearningGoal(change: GoalChange): Promise<LearningGoal> {
  const { data, error } = await createClient().rpc('set_learning_goal', {
    p_period_kind: change.periodKind, p_metric: change.metric, p_target: change.target,
    p_focus: change.focus, p_repeat_weekly: change.repeatWeekly, p_action: change.action,
    p_expected_revision: change.expectedRevision,
  });
  if (error) throw goalError(error.message);
  if (!validGoal(data)) throw new Error('Phản hồi mục tiêu không hợp lệ.');
  return data;
}

export async function loadPersonalProgress(period: ProgressPeriod): Promise<PersonalProgressData> {
  const { data, error } = await createClient().rpc('get_learning_progress', {
    p_view: 'overview', p_reference: null, p_period: period,
  });
  if (error || !data || typeof data !== 'object') throw new Error('Chưa thể tải tiến bộ cá nhân.');
  return personalProgressResponse(data, period);
}

export function personalProgressResponse(data: unknown, period: ProgressPeriod): PersonalProgressData {
  if (!data || typeof data !== 'object') throw new Error('Phản hồi tiến bộ không hợp lệ.');
  const result = data as PersonalProgressData;
  if (result.period !== period || !Number.isFinite(Date.parse(result.asOf))
    || !isCount(result.xp) || !isCount(result.activeMs) || !isCount(result.learningDays)
    || !isCount(result.totalLearningDays) || !isCount(result.todayActiveMs)
    || !result.levelProgress || !isCount(result.levelProgress.totalXp) || !isCount(result.levelProgress.level)
    || result.levelProgress.level < 1 || !isCount(result.freezeCount) || !isCount(result.timeControlVersion)
    || !Array.isArray(result.heatmap) || !Array.isArray(result.featureTotals) || !Array.isArray(result.focusTotals)
    || [result.dayGoal, result.weekGoal, result.nextWeekGoal].some(goal => goal !== null && !validGoal(goal))
    || typeof result.pending !== 'boolean' || typeof result.baselineReady !== 'boolean'
    || typeof result.timePaused !== 'boolean' || typeof result.newWordsSupported !== 'boolean'
    || !result.comparison || !result.reminder) throw new Error('Phản hồi tiến bộ không hợp lệ.');
  return result;
}

export async function setStudyPause(paused: boolean, expectedVersion: number): Promise<void> {
  const { error } = await createClient().rpc('set_study_pause', { p_paused: paused, p_expected_control_version: expectedVersion });
  if (error) throw new Error(error.message?.includes('VERSION_CONFLICT') || error.code === '40001'
    ? 'Trạng thái ghi thời gian đã thay đổi. Hãy tải lại trước khi thử lại.' : 'Chưa thể thay đổi ghi nhận thời gian.');
}

const badgeCodes = new Set(['level_journey', 'streak_rhythm', 'active_time', 'recall', 'repair',
  'words', 'synonyms', 'games', 'toeic', 'weekly_goals', 'founder']);
const frames = new Set([5, 20, 50, 100]);

export function badgeResponse(value: unknown): BadgeCollectionData {
  const data = value as BadgeCollectionData | null;
  if (!data || !Number.isFinite(Date.parse(data.asOf)) || !Array.isArray(data.groups)
    || data.groups.length !== badgeCodes.size || new Set(data.groups.map(group => group.code)).size !== badgeCodes.size
    || data.groups.some(group => !badgeCodes.has(group.code) || typeof group.supported !== 'boolean'
      || typeof group.pending !== 'boolean' || (group.progress !== null && !isCount(group.progress))
      || !Array.isArray(group.milestones) || group.milestones.some(mark => !isCount(mark.value) || mark.value < 1
        || (mark.achievementId !== null && typeof mark.achievementId !== 'string')
        || (mark.achievedAt !== null && !Number.isFinite(Date.parse(mark.achievedAt)))))
    || !data.appearance || !Array.isArray(data.appearance.selectedBadges)
    || data.appearance.selectedBadges.length > 3 || data.appearance.selectedBadges.some(id => typeof id !== 'string')
    || !Array.isArray(data.appearance.availableFrames) || data.appearance.availableFrames.some(frame => !frames.has(frame))
    || (data.appearance.avatarFrame !== null && !frames.has(data.appearance.avatarFrame))
    || (data.appearance.titleLevel !== null && !frames.has(data.appearance.titleLevel))
    || typeof data.appearance.celebrationEnabled !== 'boolean') throw new Error('Phản hồi huy hiệu không hợp lệ.');
  return data;
}

export async function loadBadges(): Promise<BadgeCollectionData> {
  const { data, error } = await createClient().rpc('get_learning_progress', { p_view: 'badges', p_reference: null, p_period: 'week' });
  if (error) throw new Error('Chưa thể tải bộ sưu tập huy hiệu.');
  return badgeResponse(data);
}

export async function setLearningPreferences(patch: LearningPreferencesPatch): Promise<BadgeCollectionData> {
  const { data, error } = await createClient().rpc('set_learning_preferences', { p_patch: patch });
  if (error) throw new Error('Chưa thể lưu cài đặt. Lựa chọn của bạn vẫn được giữ.');
  return badgeResponse(data);
}

export async function claimLearningFeedback(context: 'overview' | 'results', reference: string | null = null): Promise<LearningFeedback> {
  const { data, error } = await createClient().rpc('claim_learning_feedback', { p_context: context, p_reference: reference });
  if (error || !data || typeof data !== 'object') throw new Error('Chưa thể xác nhận thông báo học tập.');
  return feedbackResponse(data);
}

export function feedbackResponse(data: unknown): LearningFeedback {
  if (!data || typeof data !== 'object') throw new Error('Phản hồi thông báo không hợp lệ.');
  const feedback = data as LearningFeedback;
  if (!Array.isArray(feedback.levels) || feedback.levels.some(level => !isCount(level) || level < 2)
    || !Array.isArray(feedback.badges) || feedback.badges.some(badge => !badgeCodes.has(badge.group) || !isCount(badge.milestone))
    || !Array.isArray(feedback.goals) || feedback.goals.some(goal => !validGoal(goal))
    || typeof feedback.reminder !== 'boolean' || typeof feedback.statusChanged !== 'boolean')
    throw new Error('Phản hồi thông báo không hợp lệ.');
  return feedback;
}

export async function loadActivityResult(reference: string): Promise<SessionResult> {
  const client = createClient();
  // The lesson already committed. A failed allocation is retried by the job;
  // the read still tells the learner whether a confirmed result is available.
  await Promise.resolve(client.rpc('process_learning_activity', { p_reference: reference })).catch(() => undefined);
  const { data, error } = await client.rpc('get_learning_progress', {
    p_view: 'session', p_reference: reference,
  });
  if (error || !data || typeof data !== 'object') {
    throw new Error('Chưa thể tải thành tích đã lưu.');
  }
  return sessionResultResponse(data, reference);
}

export async function loadLearningSessionResult(kind: LearningSessionKind, reference: string, receipts: readonly string[] | null = null): Promise<LearningSessionResult> {
  const { data, error } = await createClient().rpc('get_learning_session_result', {
    p_kind: kind, p_reference: reference, p_receipts: receipts,
  });
  if (error || !data || (data.feedbackReference !== null
    && (typeof data.feedbackReference !== 'string' || !/^[0-9a-f-]{36}$/i.test(data.feedbackReference))))
    throw new Error('Chưa thể xác nhận tổng kết thành tích đã lưu.');
  return { ...sessionResultResponse(data, reference), feedbackReference: data.feedbackReference };
}

export function sessionResultResponse(data: unknown, reference: string): SessionResult {
  if (!data || typeof data !== 'object') throw new Error('Phản hồi thành tích không hợp lệ.');
  const result = data as Record<string, unknown>;
  if (result.reference !== reference || result.lessonSaved !== true
    || typeof result.asOf !== 'string' || !Number.isFinite(Date.parse(result.asOf))) {
    throw new Error('Phản hồi thành tích không hợp lệ.');
  }
  if (result.status === 'pending' && result.xp === null) return data as SessionResult;
  if (result.status === 'confirmed' && result.xp && typeof result.xp === 'object') {
    const xp = result.xp as Record<string, unknown>;
    const level = xp.levelProgress as Record<string, unknown> | undefined;
    if (isCount(xp.xpDelta) && isCount(xp.totalXp) && typeof xp.leveledUp === 'boolean'
      && level && isCount(level.level) && level.level > 0 && isCount(level.xpIntoLevel)
      && isCount(level.xpToNextLevel) && level.xpToNextLevel > 0 && level.totalXp === xp.totalXp) {
      return data as SessionResult;
    }
  }
  throw new Error('Phản hồi thành tích không hợp lệ.');
}
