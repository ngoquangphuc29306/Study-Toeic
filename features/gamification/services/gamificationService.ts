import { createClient } from '@/lib/supabase/client';
import type { GoalChange, LearningGoal, PersonalProgressData, ProgressPeriod, SessionResult } from '../types';

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function goalError(message?: string): Error {
  return new Error(message?.includes('VERSION_CONFLICT')
    ? 'Mục tiêu đã thay đổi ở phiên khác. Hãy tải lại trước khi lưu.'
    : 'Chưa thể lưu mục tiêu. Lựa chọn của bạn vẫn được giữ.');
}

function validGoal(value: unknown): value is LearningGoal {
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

export async function loadActivityResult(reference: string): Promise<SessionResult> {
  const client = createClient();
  // The lesson already committed. A failed allocation is retried by the job;
  // the read still tells the learner whether a confirmed result is available.
  await client.rpc('process_learning_activity', { p_reference: reference }).catch(() => undefined);
  const { data, error } = await client.rpc('get_learning_progress', {
    p_view: 'session', p_reference: reference,
  });
  if (error || !data || typeof data !== 'object') {
    throw new Error('Chưa thể tải thành tích đã lưu.');
  }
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
