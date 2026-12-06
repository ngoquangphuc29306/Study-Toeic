import type { ToeicAttemptHistoryItem } from '../historyContracts';
import type { ToeicTestMode, ToeicTestPart } from '../types';
import { listToeicAttemptHistory } from './toeicHistoryService';

export type ToeicProgressTimeRange = 7 | 30 | null;

export interface ToeicPartProgressStat {
  part: ToeicTestPart;
  totalQuestions: number;
  answeredQuestions: number;
  checkedQuestions: number;
  correctQuestions: number;
  practiceReps: number;
  isCompleted: boolean;
  accuracyPercent: number | null;
}

export interface ToeicInProgressSummary {
  attempts: number;
  answeredQuestions: number;
  totalQuestions: number;
  remainingQuestions: number;
  checkedQuestions: number;
  correctQuestions: number;
  latestAttemptId: string | null;
  latestTestId: string | null;
}

export interface ToeicDailyProgressPoint {
  day: string; // YYYY-MM-DD
  attempts: number;
  answeredQuestions: number;
  correctQuestions: number;
  accuracyPercent: number;
  estimatedScore: number | null;
  durationMinutes: number;
}

export interface ToeicProgressAnalytics {
  mode: ToeicTestMode;
  days: ToeicProgressTimeRange;
  source: 'server' | 'fallback';
  totalAttempts: number;
  inProgressAttempts: number;
  inProgress: ToeicInProgressSummary | null;
  distinctTests: number;
  totalAnswered: number;
  checkedAnswered: number;
  totalCorrect: number;
  totalWrong: number;
  totalUnanswered: number;
  accuracyPercent: number | null;
  hasMeasuredDuration: boolean;
  totalDurationMinutes: number | null;
  listeningCorrect: number;
  listeningTotal: number;
  listeningAccuracy: number | null;
  readingCorrect: number;
  readingTotal: number;
  readingAccuracy: number | null;
  bestEstimatedScore: number | null;
  avgEstimatedScore: number | null;
  streakDays: number;
  parts: ReadonlyArray<ToeicPartProgressStat>;
  daily: ReadonlyArray<ToeicDailyProgressPoint>;
  weakestPart: ToeicPartProgressStat | null;
}

const ALL_PARTS: ReadonlyArray<ToeicTestPart> = [1, 2, 3, 4, 5, 6, 7];

/**
 * Estimates a TOEIC section score (5–495 in steps of 5) from correct/total ratio.
 * Clearly presented as an estimate ("Điểm ước lượng") in the UI.
 */
export function estimateToeicSectionScore(correct: number, total: number): number | null {
  if (total <= 0) return null;
  const ratio = Math.max(0, Math.min(1, correct / total));
  const raw = 5 + ratio * 490;
  return Math.max(5, Math.min(495, Math.round(raw / 5) * 5));
}

export function estimateToeicTotalScore(
  listeningCorrect: number,
  listeningTotal: number,
  readingCorrect: number,
  readingTotal: number,
): number | null {
  const l = estimateToeicSectionScore(listeningCorrect, listeningTotal);
  const r = estimateToeicSectionScore(readingCorrect, readingTotal);
  if (l === null && r === null) return null;
  return (l ?? 5) + (r ?? 5);
}

/**
 * Computes consecutive active study days ending today or yesterday (local date).
 */
export function computeStudyStreak(activeDaysIso: ReadonlyArray<string>, todayIso?: string): number {
  const unique = new Set(activeDaysIso);
  if (unique.size === 0) return 0;

  const toDateStr = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const base = todayIso ? new Date(`${todayIso}T00:00:00`) : new Date();
  base.setHours(0, 0, 0, 0);

  let cursor = new Date(base);
  if (!unique.has(toDateStr(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!unique.has(toDateStr(cursor))) return 0;
  }

  let streak = 0;
  while (unique.has(toDateStr(cursor))) {
    streak += 1;
    cursor = new Date(cursor);
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function findWeakestPart(parts: ReadonlyArray<ToeicPartProgressStat>): ToeicPartProgressStat | null {
  const eligible = parts.filter((p) => p.checkedQuestions > 0 && p.accuracyPercent !== null);
  if (eligible.length === 0) return null;
  return [...eligible].sort(
    (a, b) => (a.accuracyPercent ?? 100) - (b.accuracyPercent ?? 100) || b.checkedQuestions - a.checkedQuestions,
  )[0];
}

function formatLocalDay(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Pure client-side aggregator used as an instant fallback when the server RPC
 * `get_toeic_progress_analytics` has not been applied to Supabase yet.
 */
export function buildFallbackProgressAnalytics(
  items: ReadonlyArray<ToeicAttemptHistoryItem>,
  mode: ToeicTestMode,
  days: ToeicProgressTimeRange,
  hiddenTestIds: ReadonlySet<string> = new Set(),
  todayIso?: string,
  scopedTestIds?: ReadonlyArray<string>,
): ToeicProgressAnalytics {
  const nowMs = todayIso ? new Date(`${todayIso}T23:59:59`).getTime() : Date.now();
  const cutoffMs = days ? nowMs - days * 86_400_000 : null;
  const allowedSet = scopedTestIds ? new Set(scopedTestIds) : null;

  const allSubmittedDays = items
    .filter(
      (i) =>
        i.status === 'submitted' &&
        i.submittedAt &&
        (!allowedSet || allowedSet.has(i.testId)),
    )
    .map((i) => formatLocalDay(i.submittedAt!));

  const scoped = items.filter((item) => {
    if (item.status !== 'submitted' || item.mode !== mode) return false;
    if (allowedSet && !allowedSet.has(item.testId)) return false;
    if (hiddenTestIds.has(item.testId)) return false;
    if (cutoffMs !== null && item.submittedAt) {
      if (new Date(item.submittedAt).getTime() < cutoffMs) return false;
    }
    return true;
  });

  let totalAnswered = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalUnanswered = 0;
  let listeningCorrect = 0;
  let listeningTotal = 0;
  let readingCorrect = 0;
  let readingTotal = 0;
  const distinctTests = new Set<string>();
  const estimatedScores: number[] = [];

  const partAcc = new Map<ToeicTestPart, { total: number; answered: number; correct: number }>();
  for (const p of ALL_PARTS) partAcc.set(p, { total: 0, answered: 0, correct: 0 });

  const dailyAcc = new Map<
    string,
    {
      attempts: number;
      answered: number;
      correct: number;
      lCorrect: number;
      lTotal: number;
      rCorrect: number;
      rTotal: number;
      durationSec: number;
    }
  >();

  for (const item of scoped) {
    distinctTests.add(item.testId);
    const correct = item.correctQuestions ?? 0;
    const answered = item.answeredQuestions ?? correct;
    const wrong = Math.max(0, answered - correct);
    const unanswered = Math.max(0, item.totalQuestions - answered);
    const lC = item.listeningCorrect ?? 0;
    const lT = item.listeningTotal ?? 0;
    const rC = item.readingCorrect ?? 0;
    const rT = item.readingTotal ?? 0;

    totalAnswered += answered;
    totalCorrect += correct;
    totalWrong += wrong;
    totalUnanswered += mode === 'exam' ? unanswered : 0;
    listeningCorrect += lC;
    listeningTotal += lT;
    readingCorrect += rC;
    readingTotal += rT;

    const est = estimateToeicTotalScore(lC, lT, rC, rT);
    if (est !== null) estimatedScores.push(est);

    // Single-part practice gives per-part stats in fallback mode
    if (item.selectedParts.length === 1) {
      const part = item.selectedParts[0];
      const bucket = partAcc.get(part)!;
      bucket.total = Math.max(bucket.total, item.totalQuestions);
      bucket.answered = Math.min(bucket.total || answered, Math.max(bucket.answered, answered));
      bucket.correct = Math.min(bucket.answered, Math.max(bucket.correct, correct));
    }

    if (item.submittedAt) {
      const dayKey = formatLocalDay(item.submittedAt);
      const cur = dailyAcc.get(dayKey) ?? {
        attempts: 0,
        answered: 0,
        correct: 0,
        lCorrect: 0,
        lTotal: 0,
        rCorrect: 0,
        rTotal: 0,
        durationSec: 0,
      };
      cur.attempts += 1;
      cur.answered += answered;
      cur.correct += correct;
      cur.lCorrect += lC;
      cur.lTotal += lT;
      cur.rCorrect += rC;
      cur.rTotal += rT;
      dailyAcc.set(dayKey, cur);
    }
  }

  const parts: ToeicPartProgressStat[] = ALL_PARTS.map((part) => {
    const b = partAcc.get(part)!;
    return {
      part,
      totalQuestions: b.total,
      answeredQuestions: b.answered,
      checkedQuestions: b.answered,
      correctQuestions: b.correct,
      practiceReps: b.answered,
      isCompleted: b.total > 0 && b.answered >= b.total,
      accuracyPercent: b.answered > 0 ? Math.round((b.correct / b.answered) * 100) : null,
    };
  });

  const daily: ToeicDailyProgressPoint[] = [...dailyAcc.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, d]) => ({
      day,
      attempts: d.attempts,
      answeredQuestions: d.answered,
      correctQuestions: d.correct,
      accuracyPercent: d.answered > 0 ? Math.round((d.correct / d.answered) * 100) : 0,
      estimatedScore: estimateToeicTotalScore(d.lCorrect, d.lTotal, d.rCorrect, d.rTotal),
      durationMinutes: 0,
    }));

  const bestEstimatedScore = estimatedScores.length > 0 ? Math.max(...estimatedScores) : null;
  const avgEstimatedScore =
    estimatedScores.length > 0
      ? Math.round(estimatedScores.reduce((sum, s) => sum + s, 0) / estimatedScores.length / 5) * 5
      : null;

  return {
    mode,
    days,
    source: 'fallback',
    totalAttempts: scoped.length,
    inProgressAttempts: 0,
    inProgress: null,
    distinctTests: distinctTests.size,
    totalAnswered,
    checkedAnswered: totalAnswered,
    totalCorrect,
    totalWrong,
    totalUnanswered,
    accuracyPercent: totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : null,
    hasMeasuredDuration: false,
    totalDurationMinutes: null,
    listeningCorrect,
    listeningTotal,
    listeningAccuracy: listeningTotal > 0 ? Math.round((listeningCorrect / listeningTotal) * 100) : null,
    readingCorrect,
    readingTotal,
    readingAccuracy: readingTotal > 0 ? Math.round((readingCorrect / readingTotal) * 100) : null,
    bestEstimatedScore,
    avgEstimatedScore,
    streakDays: computeStudyStreak(allSubmittedDays, todayIso),
    parts,
    daily,
    weakestPart: findWeakestPart(parts),
  };
}

export async function getToeicProgressAnalytics(
  mode: ToeicTestMode,
  days: ToeicProgressTimeRange,
  hiddenTestIds: ReadonlySet<string> = new Set(),
  scopedTestIds?: ReadonlyArray<string>,
): Promise<ToeicProgressAnalytics> {
  if (scopedTestIds && scopedTestIds.length === 0) {
    return buildFallbackProgressAnalytics([], mode, days, hiddenTestIds, undefined, []);
  }
  try {
    const { createClient } = await import('@/lib/supabase/client');
    const rpcParams: { p_mode: ToeicTestMode; p_days: ToeicProgressTimeRange; p_test_ids?: string[] } = {
      p_mode: mode,
      p_days: days,
    };
    if (scopedTestIds) {
      rpcParams.p_test_ids = [...scopedTestIds];
    }
    const { data, error } = await createClient().rpc('get_toeic_progress_analytics', rpcParams);
    if (!error && data && typeof data === 'object') {
      const payload = data as {
        summary?: Record<string, number>;
        inProgress?: {
          attempts?: number;
          total_questions?: number;
          answered_questions?: number;
          checked_questions?: number;
          correct_questions?: number;
          latest_attempt_id?: string | null;
          latest_test_id?: string | null;
        } | null;
        examSubmissions?: Array<{
          listening_correct?: number;
          listening_total?: number;
          reading_correct?: number;
          reading_total?: number;
        }>;
        parts?: Array<{
          part: number;
          scope_total_questions?: number;
          total_questions?: number;
          unique_answered_questions?: number;
          answered_questions?: number;
          checked_questions?: number;
          correct_questions?: number;
          practice_reps?: number;
        }>;
        daily?: Array<{
          day: string;
          attempts: number;
          answered_questions: number;
          correct_questions: number;
          listening_correct: number;
          listening_total: number;
          reading_correct: number;
          reading_total: number;
          duration_seconds: number;
        }>;
        activeDays?: string[];
      };

      const s = payload.summary ?? {};
      const partMap = new Map<
        number,
        {
          total: number;
          answered: number;
          checked: number;
          correct: number;
          reps: number;
        }
      >();
      for (const row of payload.parts ?? []) {
        const answered = row.unique_answered_questions ?? row.answered_questions ?? 0;
        const checked = row.checked_questions ?? answered;
        partMap.set(row.part, {
          total: row.scope_total_questions ?? row.total_questions ?? 0,
          answered,
          checked,
          correct: row.correct_questions ?? 0,
          reps: row.practice_reps ?? answered,
        });
      }
      const parts: ToeicPartProgressStat[] = ALL_PARTS.map((part) => {
        const b = partMap.get(part) ?? { total: 0, answered: 0, checked: 0, correct: 0, reps: 0 };
        return {
          part,
          totalQuestions: b.total,
          answeredQuestions: b.answered,
          checkedQuestions: b.checked,
          correctQuestions: b.correct,
          practiceReps: b.reps,
          isCompleted: b.total > 0 && b.answered >= b.total,
          accuracyPercent: b.checked > 0 ? Math.round((b.correct / b.checked) * 100) : null,
        };
      });

      const daily: ToeicDailyProgressPoint[] = (payload.daily ?? []).map((d) => ({
        day: d.day,
        attempts: d.attempts ?? 0,
        answeredQuestions: d.answered_questions ?? 0,
        correctQuestions: d.correct_questions ?? 0,
        accuracyPercent:
          (d.answered_questions ?? 0) > 0
            ? Math.round(((d.correct_questions ?? 0) / d.answered_questions) * 100)
            : 0,
        estimatedScore: estimateToeicTotalScore(
          d.listening_correct ?? 0,
          d.listening_total ?? 0,
          d.reading_correct ?? 0,
          d.reading_total ?? 0,
        ),
        durationMinutes: Math.round((d.duration_seconds ?? 0) / 60),
      }));

      // Prefer per-submission exam scores (accurate per submission); fall back to daily scores for older RPC payloads
      const submissionScores = (payload.examSubmissions ?? [])
        .map((sub) =>
          estimateToeicTotalScore(
            sub.listening_correct ?? 0,
            sub.listening_total ?? 0,
            sub.reading_correct ?? 0,
            sub.reading_total ?? 0,
          ),
        )
        .filter((score): score is number => score !== null);
      const scoreSeries =
        submissionScores.length > 0
          ? submissionScores
          : daily
              .map((d) => d.estimatedScore)
              .filter((score): score is number => score !== null);

      const totalAnswered = s.total_answered ?? 0;
      const checkedAnswered = s.checked_answered ?? totalAnswered;
      const totalCorrect = s.total_correct ?? 0;
      const lC = s.listening_correct ?? 0;
      const lT = s.listening_total ?? 0;
      const rC = s.reading_correct ?? 0;
      const rT = s.reading_total ?? 0;
      const measuredActiveSec = s.total_active_duration_seconds ?? 0;
      const hasMeasuredDuration = measuredActiveSec > 0;

      const rawInProg = payload.inProgress;
      const inProgress: ToeicInProgressSummary | null =
        rawInProg && (rawInProg.attempts ?? 0) > 0
          ? {
              attempts: rawInProg.attempts ?? 0,
              answeredQuestions: rawInProg.answered_questions ?? 0,
              totalQuestions: rawInProg.total_questions ?? 0,
              remainingQuestions: Math.max(
                0,
                (rawInProg.total_questions ?? 0) - (rawInProg.answered_questions ?? 0),
              ),
              checkedQuestions: rawInProg.checked_questions ?? 0,
              correctQuestions: rawInProg.correct_questions ?? 0,
              latestAttemptId: rawInProg.latest_attempt_id ?? null,
              latestTestId: rawInProg.latest_test_id ?? null,
            }
          : null;

      return {
        mode,
        days,
        source: 'server',
        totalAttempts: s.submitted_attempts ?? s.total_attempts ?? 0,
        inProgressAttempts: s.in_progress_attempts ?? inProgress?.attempts ?? 0,
        inProgress,
        distinctTests: s.distinct_tests ?? 0,
        totalAnswered,
        checkedAnswered,
        totalCorrect,
        totalWrong: s.total_wrong ?? 0,
        totalUnanswered: s.total_unanswered ?? 0,
        accuracyPercent: checkedAnswered > 0 ? Math.round((totalCorrect / checkedAnswered) * 100) : null,
        hasMeasuredDuration,
        totalDurationMinutes: hasMeasuredDuration ? Math.max(1, Math.round(measuredActiveSec / 60)) : null,
        listeningCorrect: lC,
        listeningTotal: lT,
        listeningAccuracy: lT > 0 ? Math.round((lC / lT) * 100) : null,
        readingCorrect: rC,
        readingTotal: rT,
        readingAccuracy: rT > 0 ? Math.round((rC / rT) * 100) : null,
        bestEstimatedScore: scoreSeries.length > 0 ? Math.max(...scoreSeries) : null,
        avgEstimatedScore:
          scoreSeries.length > 0
            ? Math.round(scoreSeries.reduce((sum, v) => sum + v, 0) / scoreSeries.length / 5) * 5
            : null,
        streakDays: computeStudyStreak(payload.activeDays ?? []),
        parts,
        daily,
        weakestPart: findWeakestPart(parts),
      };
    }
  } catch {
    // RPC not deployed yet -> fall through to client-side history aggregation
  }

  const submittedPage = await listToeicAttemptHistory({ status: 'submitted', limit: 200, offset: 0 }).catch(() => ({
    items: [],
    limit: 200,
    offset: 0,
    total: 0,
  }));

  const fallback = buildFallbackProgressAnalytics(
    submittedPage.items,
    mode,
    days,
    hiddenTestIds,
    undefined,
    scopedTestIds,
  );

  // Enrich fallback with active in-progress sessions via getToeicTestProgress (zero double-counting)
  if (scopedTestIds && scopedTestIds.length > 0) {
    try {
      const [{ getToeicTestProgress }, { getToeicAttemptSession }] = await Promise.all([
        import('./toeicHistoryService'),
        import('./toeicAttemptService'),
      ]);
      const summaries = await getToeicTestProgress(scopedTestIds);
      const activeTargets = summaries.filter(
        (s) => s.hasActiveAttempt && s.latestAttemptId && !hiddenTestIds.has(s.testId),
      );
      if (activeTargets.length > 0) {
        const sessions = await Promise.all(
          activeTargets.slice(0, 10).map((item) => getToeicAttemptSession(item.latestAttemptId!).catch(() => null)),
        );
        const matchingSessions = sessions.filter(
          (s): s is NonNullable<typeof s> => Boolean(s && s.status === 'in_progress' && s.mode === mode),
        );
        if (matchingSessions.length > 0) {
          let activeAnswered = 0;
          let activeTotal = 0;
          for (const s of matchingSessions) {
            activeTotal += s.totalQuestions;
            activeAnswered += s.answers.filter((a) => a.selectedAnswer !== null).length;
          }
          const inProgress: ToeicInProgressSummary = {
            attempts: matchingSessions.length,
            answeredQuestions: activeAnswered,
            totalQuestions: activeTotal,
            remainingQuestions: Math.max(0, activeTotal - activeAnswered),
            checkedQuestions: 0,
            correctQuestions: 0,
            latestAttemptId: matchingSessions[0]?.attemptId ?? null,
            latestTestId: matchingSessions[0]?.testId ?? null,
          };
          return {
            ...fallback,
            inProgressAttempts: matchingSessions.length,
            inProgress,
            totalAnswered: mode === 'practice' ? fallback.totalAnswered + activeAnswered : fallback.totalAnswered,
          };
        }
      }
    } catch {
      return fallback;
    }
  }

  return fallback;
}
