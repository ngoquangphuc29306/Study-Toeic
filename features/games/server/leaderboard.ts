import type { GameKind } from '../config/gameCatalog';

export interface WeeklyLeaderboardRow {
  userId: string;
  rank: number;
  displayName: string;
  avatarPath?: string | null;
  totalScore: number;
  gamesPlayed: number;
  totalCorrect: number;
  isMe: boolean;
}

export interface WeeklyLeaderboardMe {
  userId: string;
  rank: number;
  displayName: string;
  avatarPath?: string | null;
  totalScore: number;
  gamesPlayed: number;
  totalCorrect: number;
  gapToNextRank: number | null;
}

export interface WeeklyLeaderboardData {
  kind: GameKind | null;
  weekStart: string;
  weekEnd: string;
  totalPlayers: number;
  topThree: WeeklyLeaderboardRow[];
  rows: WeeklyLeaderboardRow[];
  me: WeeklyLeaderboardMe | null;
}

async function getSupabase() {
  const { createClient } = await import('@/lib/supabase/client');
  return createClient();
}

export async function getWeeklyLeaderboard(params: {
  kind?: GameKind | null;
  limit?: number;
  offset?: number;
}): Promise<WeeklyLeaderboardData> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_weekly_leaderboard', {
    p_kind: params.kind ?? null,
    p_limit: params.limit ?? 20,
    p_offset: params.offset ?? 0,
  });
  if (error) {
    throw new Error(error.message || 'Không thể tải bảng xếp hạng tuần.');
  }
  const obj = (data ?? {}) as Record<string, unknown>;
  return {
    kind: typeof obj.kind === 'string' ? (obj.kind as GameKind) : null,
    weekStart: typeof obj.weekStart === 'string' ? obj.weekStart : new Date().toISOString(),
    weekEnd: typeof obj.weekEnd === 'string' ? obj.weekEnd : new Date().toISOString(),
    totalPlayers: Number(obj.totalPlayers ?? 0),
    topThree: Array.isArray(obj.topThree) ? (obj.topThree as WeeklyLeaderboardRow[]) : [],
    rows: Array.isArray(obj.rows) ? (obj.rows as WeeklyLeaderboardRow[]) : [],
    me: obj.me && typeof obj.me === 'object' ? (obj.me as WeeklyLeaderboardMe) : null,
  };
}
