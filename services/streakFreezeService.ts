import { createClient } from '@/lib/supabase/client';
import { getConsecutiveLocalStreak } from '@/lib/date/localDate';
import {
  DEFAULT_STARTING_FREEZES,
  resolveStreakWithFreeze,
} from '@/lib/streak/streakFreeze';
import { setCachedStreakFreezeCount } from '@/lib/studyTimeTracker';

interface StreakFreezeRow {
  user_id: string;
  freeze_count: number;
  frozen_dates: string[] | null;
  last_milestone_awarded: number;
}

export interface StreakFreezeSyncResult {
  streak: number;
  freezeCount: number;
  frozenDates: string[];
  freezeUsedForDate: string | null;
  earnedFreeze: boolean;
  qualifiedToday?: boolean;
}

/**
 * Load, evaluate, and persist a user's Streak Freeze state in Supabase.
 * Falls back gracefully to standard streak calculation if the table is unavailable.
 */
export async function syncStreakWithFreeze(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  studiedDates: ReadonlySet<string>,
  referenceDate: Date = new Date(),
  useAuthoritativeStatus = false
): Promise<StreakFreezeSyncResult> {
  try {
    // Accounts remain on the legacy writer until their verified cutover
    // baseline is installed. A migrated account only reads server outcomes.
    if (useAuthoritativeStatus && typeof supabase.rpc === 'function') {
      const { data: status, error } = await supabase.rpc('get_learning_day_status');
      if (error || typeof status?.baselineReady !== 'boolean') throw new Error('Chưa thể xác nhận chuỗi học.');
      if (status?.baselineReady === true && Number.isSafeInteger(status.currentStreak)
        && Number.isSafeInteger(status.freezeCount) && status.freezeCount >= 0) {
        setCachedStreakFreezeCount(status.freezeCount);
        return {
          streak: status.currentStreak,
          freezeCount: status.freezeCount,
          frozenDates: Array.isArray(status.frozenDates) ? status.frozenDates : [],
          freezeUsedForDate: status.freezeUsedForDate ?? null,
          earnedFreeze: false,
          qualifiedToday: status.qualified === true,
        };
      }
      if (status.baselineReady) throw new Error('Chưa thể xác nhận chuỗi học.');
    }
    const { data, error } = await supabase
      .from('user_streak_freezes')
      .select('user_id, freeze_count, frozen_dates, last_milestone_awarded')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    let row = data as StreakFreezeRow | null;
    let isNewRow = false;

    if (!row) {
      row = {
        user_id: userId,
        freeze_count: DEFAULT_STARTING_FREEZES,
        frozen_dates: [],
        last_milestone_awarded: 0,
      };
      isNewRow = true;
    }

    const resolved = resolveStreakWithFreeze({
      studiedDates,
      freezeCount: row.freeze_count,
      frozenDates: Array.isArray(row.frozen_dates) ? row.frozen_dates : [],
      lastMilestoneAwarded: row.last_milestone_awarded ?? 0,
      referenceDate,
    });

    if (isNewRow || resolved.changed) {
      const { error: upsertError } = await supabase
        .from('user_streak_freezes')
        .upsert(
          {
            user_id: userId,
            freeze_count: resolved.freezeCount,
            frozen_dates: resolved.frozenDates,
            last_milestone_awarded: resolved.lastMilestoneAwarded,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );

      if (upsertError) {
        console.warn('syncStreakWithFreeze upsert warning:', upsertError);
      }
    }

    setCachedStreakFreezeCount(resolved.freezeCount);

    return {
      streak: resolved.streak,
      freezeCount: resolved.freezeCount,
      frozenDates: resolved.frozenDates,
      freezeUsedForDate: resolved.freezeUsedForDate,
      earnedFreeze: resolved.earnedFreeze,
    };
  } catch (error) {
    if (useAuthoritativeStatus) throw error;
    // Graceful fallback when migration is not applied or in mocked unit tests
    return {
      streak: getConsecutiveLocalStreak(studiedDates, referenceDate),
      freezeCount: 0,
      frozenDates: [],
      freezeUsedForDate: null,
      earnedFreeze: false,
    };
  }
}
