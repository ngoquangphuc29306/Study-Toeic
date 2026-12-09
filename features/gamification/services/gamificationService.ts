import { createClient } from '@/lib/supabase/client';
import type { SessionResult } from '../types';

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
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
