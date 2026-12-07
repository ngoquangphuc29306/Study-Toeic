/**
 * Dashboard Service
 *
 * Phase 7: Real Supabase data for Dashboard metrics
 * Replaces localStorage-based statistics with queries against:
 * - vocabularies (total counts)
 * - user_vocab_progress (status counts, due counts)
 * - review_logs (today activity, streak calculation, recent activity)
 */

import { createClient } from '@/lib/supabase/client';
import { isUnauthorizedError, throwIfUnauthorized } from '@/lib/supabase/authRetry';
import type { LearningStatus } from '@/lib/types';
import {
  getConsecutiveLocalStreak,
  getLocalDateKey,
  getLocalDayRange,
  getLocalDayStart,
  getRecentLocalDateKeys,
} from '@/lib/date/localDate';
import { listToeicAttemptHistory } from '@/features/toeic-tests/services/toeicHistoryService';
import { syncStreakWithFreeze } from '@/services/streakFreezeService';

export interface DashboardMetrics {
  totalVocabulary: number;
  newVocabulary: number;
  learningVocabulary: number;
  masteredVocabulary: number;
  dueVocabulary: number; // Current count of words due for review
  reviewsToday: number; // Total review actions today (includes duplicates)
  uniqueVocabularyStudiedToday: number; // Unique due words reviewed today (previous_interval_hours > 0)
  newVocabularyStudiedToday: number; // Unique new words studied today (previous_interval_hours = 0)
  studyStreak: number;
  difficultVocabulary: number;
  studiedToday?: boolean; // True when user completed any vocab review OR TOEIC test today
  toeicAttemptsToday?: number; // Submitted TOEIC practice/exam sessions today
  streakFreezeCount?: number; // Available Streak Freezes (0-3)
  frozenDates?: string[]; // Local YYYY-MM-DD dates protected by Streak Freeze
  freezeUsedForDate?: string | null; // Set when a Freeze was just auto-consumed for yesterday
}

export interface WeekActivityPoint {
  date: string;
  count: number;
  vocabCount?: number;
  toeicCount?: number;
}

export interface RecentActivity {
  vocabulary_id: string;
  rating: string;
  reviewed_at: string;
  word?: string;
  topic_name?: string;
}

/**
 * Get dashboard metrics for current authenticated user
 * All queries are user-scoped through Supabase RLS
 */
export async function getDashboardMetrics(authenticatedUserId?: string): Promise<DashboardMetrics> {
  const supabase = createClient();

  // Verify authentication
  let resolvedUserId: string;
  if (authenticatedUserId) {
    resolvedUserId = authenticatedUserId;
  } else {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }
    resolvedUserId = user.id;
  }

  const now = new Date();
  const { start: startOfToday, end: endOfToday } = getLocalDayRange(now);

  try {
    // Performance: Run all 5 independent queries in parallel instead of sequentially.
    // With Supabase Free plan and ~4000 words, this reduces latency from ~1500ms to ~300ms.
    const [totalResult, progressResult, todayReviewsResult, todayNewWordsResult, streakResult] = await Promise.all([
      // Query 1: Total vocabulary count (RLS filters by user_id)
      supabase
        .from('vocabularies')
        .select('*', { count: 'exact', head: true }),

      // Query 2: Progress status counts
      supabase
        .from('user_vocab_progress')
        .select('status, again_count, next_review_at'),

      // Query 3: Today's DUE reviews (exclude new word first studies)
      // previous_interval_hours > 0 means word was already studied before (actual review)
      supabase
        .from('review_logs')
        .select('id, vocabulary_id')
        .gte('reviewed_at', startOfToday.toISOString())
        .lte('reviewed_at', endOfToday.toISOString())
        .gt('previous_interval_hours', 0),

      // Query 3b: Today's NEW word studies (first-time studies only)
      supabase
        .from('review_logs')
        .select('id, vocabulary_id')
        .gte('reviewed_at', startOfToday.toISOString())
        .lte('reviewed_at', endOfToday.toISOString())
        .eq('previous_interval_hours', 0),

      // Query 4: Study streak (consecutive days with reviews + Streak Freeze protection)
      calculateStudyStreak(supabase, resolvedUserId, now),
    ]);

    // Validate query results
    if (totalResult.error) {
      throwIfUnauthorized(totalResult.error);
      throw totalResult.error;
    }
    if (progressResult.error) {
      throwIfUnauthorized(progressResult.error);
      throw progressResult.error;
    }
    if (todayReviewsResult.error) {
      throwIfUnauthorized(todayReviewsResult.error);
      throw todayReviewsResult.error;
    }
    if (todayNewWordsResult.error) {
      throwIfUnauthorized(todayNewWordsResult.error);
      throw todayNewWordsResult.error;
    }

    const totalCount = totalResult.count;
    const progressData = progressResult.data;
    const todayReviews = todayReviewsResult.data;
    const todayNewWords = todayNewWordsResult.data;
    const {
      streak,
      studiedToday,
      toeicAttemptsToday,
      streakFreezeCount,
      frozenDates,
      freezeUsedForDate,
    } = streakResult;

    // Calculate status counts and due count
    const progressMap = new Map<LearningStatus, number>();
    let dueCount = 0;
    let difficultCount = 0;

    if (progressData) {
      (progressData as Array<{ status: string; again_count: number; next_review_at: string | null }>).forEach((p) => {
        const status = p.status as LearningStatus;
        progressMap.set(status, (progressMap.get(status) || 0) + 1);

        // Due if: status != 'mastered' AND next_review_at <= now
        if (status !== 'mastered' && p.next_review_at) {
          const nextReview = new Date(p.next_review_at);
          if (nextReview <= now) {
            dueCount++;
          }
        }

        // Difficult if: again_count >= 5
        if (p.again_count >= 5) {
          difficultCount++;
        }
      });
    }

    const learningCount = progressMap.get('learning') || 0;
    const masteredCount = progressMap.get('mastered') || 0;
    const totalWithProgress = learningCount + masteredCount;
    const newCount = Math.max(0, (totalCount || 0) - totalWithProgress);

    const reviewsToday = todayReviews?.length || 0;
    const uniqueVocabToday = todayReviews
      ? new Set((todayReviews as Array<{ vocabulary_id: string }>).map(r => r.vocabulary_id)).size
      : 0;

    const newWordsStudiedToday = todayNewWords
      ? new Set((todayNewWords as Array<{ vocabulary_id: string }>).map(r => r.vocabulary_id)).size
      : 0;

    return {
      totalVocabulary: totalCount || 0,
      newVocabulary: newCount,
      learningVocabulary: learningCount,
      masteredVocabulary: masteredCount,
      dueVocabulary: dueCount,
      reviewsToday,
      uniqueVocabularyStudiedToday: uniqueVocabToday,
      newVocabularyStudiedToday: newWordsStudiedToday,
      studyStreak: streak,
      difficultVocabulary: difficultCount,
      studiedToday: studiedToday || reviewsToday > 0 || newWordsStudiedToday > 0 || toeicAttemptsToday > 0,
      toeicAttemptsToday,
      streakFreezeCount,
      frozenDates,
      freezeUsedForDate,
    };
  } catch (err) {
    if (isUnauthorizedError(err)) throw err;
    console.error('getDashboardMetrics error:', err);
    throw new Error('Không thể tải thống kê Dashboard. Vui lòng thử lại.');
  }
}

/**
 * Calculate unified study streak: consecutive local days with at least one
 * vocabulary review OR submitted TOEIC test attempt.
 * Orders newest-first so PostgREST row caps never truncate today/yesterday.
 */
async function calculateStudyStreak(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  referenceDate: Date = new Date()
): Promise<{
  streak: number;
  studiedToday: boolean;
  toeicAttemptsToday: number;
  streakFreezeCount: number;
  frozenDates: string[];
  freezeUsedForDate: string | null;
}> {
  const today = new Date(referenceDate);
  const todayKey = getLocalDateKey(today);

  const maxDaysBack = 365;
  const boundaryDate = new Date(today);
  boundaryDate.setDate(boundaryDate.getDate() - maxDaysBack);
  const startBoundary = getLocalDayStart(boundaryDate);

  const [reviewsResult, toeicHistory] = await Promise.all([
    supabase
      .from('review_logs')
      .select('reviewed_at')
      .gte('reviewed_at', startBoundary.toISOString())
      .order('reviewed_at', { ascending: false })
      .limit(2000),
    listToeicAttemptHistory({ status: 'submitted', limit: 50, offset: 0 }).catch(() => ({
      items: [],
      limit: 50,
      offset: 0,
      total: 0,
    })),
  ]);

  if (reviewsResult.error) {
    throwIfUnauthorized(reviewsResult.error);
    throw reviewsResult.error;
  }

  const studiedDates = new Set<string>();
  const reviews = reviewsResult.data as Array<{ reviewed_at: string }> | null;
  if (reviews) {
    reviews.forEach((review) => {
      studiedDates.add(getLocalDateKey(new Date(review.reviewed_at)));
    });
  }

  let toeicAttemptsToday = 0;
  for (const attempt of toeicHistory.items) {
    const ts = attempt.submittedAt ?? attempt.startedAt;
    if (!ts) continue;
    const dateKey = getLocalDateKey(new Date(ts));
    studiedDates.add(dateKey);
    if (dateKey === todayKey) toeicAttemptsToday += 1;
  }

  const freezeSync = await syncStreakWithFreeze(supabase, userId, studiedDates, today);

  return {
    streak: freezeSync.streak,
    studiedToday: studiedDates.has(todayKey),
    toeicAttemptsToday,
    streakFreezeCount: freezeSync.freezeCount,
    frozenDates: freezeSync.frozenDates,
    freezeUsedForDate: freezeSync.freezeUsedForDate,
  };
}

/**
 * Get recent activity (last N review actions)
 * Returns review logs with vocabulary word and topic name
 */
export async function getRecentActivity(limit: number = 10): Promise<RecentActivity[]> {
  const supabase = createClient();

  // Verify authentication
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }

  try {
    // Query review_logs with vocabulary join
    const { data, error } = await supabase
      .from('review_logs')
      .select(`
        vocabulary_id,
        rating,
        reviewed_at,
        vocabularies!inner(word, topic_id, topics(name))
      `)
      .order('reviewed_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    if (!data) return [];

    // Transform joined data
    return data.map((log: any) => ({
      vocabulary_id: log.vocabulary_id,
      rating: log.rating,
      reviewed_at: log.reviewed_at,
      word: log.vocabularies?.word,
      topic_name: log.vocabularies?.topics?.name,
    }));
  } catch (err) {
    console.error('getRecentActivity error:', err);
    throw new Error('Không thể tải hoạt động gần đây. Vui lòng thử lại.');
  }
}

/**
 * Get unified study dates for week visualization (vocabulary reviews + TOEIC attempts)
 * Covers the full current Mon-Sun week AND the last 7 rolling days.
 */
export async function getWeekActivity(authenticatedUserId?: string): Promise<WeekActivityPoint[]> {
  const supabase = createClient();

  if (!authenticatedUserId) {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }
  }

  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const startOfWindow = getLocalDayStart(sevenDaysAgo);

  try {
    const [reviewsResult, toeicHistory] = await Promise.all([
      supabase
        .from('review_logs')
        .select('reviewed_at')
        .gte('reviewed_at', startOfWindow.toISOString())
        .order('reviewed_at', { ascending: false })
        .limit(2000),
      listToeicAttemptHistory({ status: 'submitted', limit: 50, offset: 0 }).catch(() => ({
        items: [],
        limit: 50,
        offset: 0,
        total: 0,
      })),
    ]);

    if (reviewsResult.error) throw reviewsResult.error;

    const buckets = new Map<string, { vocabCount: number; toeicCount: number }>();
    getRecentLocalDateKeys(7, today).forEach((dateKey) => {
      buckets.set(dateKey, { vocabCount: 0, toeicCount: 0 });
    });

    if (reviewsResult.data) {
      (reviewsResult.data as Array<{ reviewed_at: string }>).forEach((review) => {
        const localDateStr = getLocalDateKey(new Date(review.reviewed_at));
        const cur = buckets.get(localDateStr) ?? { vocabCount: 0, toeicCount: 0 };
        cur.vocabCount += 1;
        buckets.set(localDateStr, cur);
      });
    }

    for (const attempt of toeicHistory.items) {
      const ts = attempt.submittedAt ?? attempt.startedAt;
      if (!ts) continue;
      const attemptDate = new Date(ts);
      if (attemptDate < startOfWindow) continue;
      const localDateStr = getLocalDateKey(attemptDate);
      const cur = buckets.get(localDateStr) ?? { vocabCount: 0, toeicCount: 0 };
      cur.toeicCount += 1;
      buckets.set(localDateStr, cur);
    }

    return Array.from(buckets.entries())
      .map(([date, b]) => ({
        date,
        count: b.vocabCount + b.toeicCount,
        vocabCount: b.vocabCount,
        toeicCount: b.toeicCount,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (err) {
    if (isUnauthorizedError(err)) throw err;
    console.error('getWeekActivity error:', err);
    throw new Error('Không thể tải hoạt động tuần. Vui lòng thử lại.');
  }
}
