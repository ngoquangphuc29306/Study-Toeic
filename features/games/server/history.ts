import type { GameKind, GameMode } from '../config/gameCatalog';
import type { GameSourceScope } from '../services/gameSessionService';

export interface GameHistoryEntry {
  sessionId: string;
  kind: GameKind;
  mode: GameMode;
  length: number;
  scope: GameSourceScope;
  status: 'completed' | 'abandoned';
  score: number;
  correct: number;
  finishedAt: string;
  playerCount: number;
  rank: number | null;
}

export interface GameHistoryPageResult {
  total: number;
  items: GameHistoryEntry[];
}

async function getSupabase() {
  const { createClient } = await import('@/lib/supabase/client');
  return createClient();
}

export async function getGameHistory(params: {
  kind?: GameKind | null;
  mode?: GameMode | null;
  limit?: number;
  offset?: number;
}): Promise<GameHistoryPageResult> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_game_history', {
    p_kind: params.kind ?? null,
    p_mode: params.mode ?? null,
    p_limit: params.limit ?? 20,
    p_offset: params.offset ?? 0,
  });
  if (error) {
    throw new Error(error.message || 'Không thể tải lịch sử chơi Game.');
  }
  const obj = (data ?? {}) as Record<string, unknown>;
  return {
    total: Number(obj.total ?? 0),
    items: Array.isArray(obj.items) ? (obj.items as GameHistoryEntry[]) : [],
  };
}
