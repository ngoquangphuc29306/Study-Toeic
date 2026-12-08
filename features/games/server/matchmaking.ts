import type { GameKind } from '../config/gameCatalog';
import { prepareGameContent } from '../services/gameSessionService';
import { mapLobbyRpcError, parseLobbyState, type GameLobbyState } from './lobbyTypes';

async function getSupabase() {
  const { createClient } = await import('@/lib/supabase/client');
  return createClient();
}

export async function joinQuickMatch(kind: GameKind, length: number): Promise<GameLobbyState> {
  if (kind === 'sentence') await prepareGameContent({ kind, length, scope: { type: 'shared' } });
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('join_quick_match', {
    p_kind: kind,
    p_length: length,
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Không thể vào hàng chờ ghép đối thủ.');
  }
  return parseLobbyState(data);
}

export async function getLobbyState(lobbyId: string): Promise<GameLobbyState> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_lobby_state', {
    p_lobby: lobbyId,
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Không thể tải trạng thái phòng chờ.');
  }
  return parseLobbyState(data);
}

export async function startLobbyNow(lobbyId: string): Promise<GameLobbyState> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('start_lobby_now', {
    p_lobby: lobbyId,
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Chưa thể bắt đầu ván lúc này.');
  }
  return parseLobbyState(data);
}

export async function leaveLobby(lobbyId: string): Promise<void> {
  const supabase = await getSupabase();
  const { error } = await supabase.rpc('leave_lobby', {
    p_lobby: lobbyId,
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Không thể rời phòng chờ.');
  }
}

export async function sendLobbyMessage(lobbyId: string, body: string): Promise<GameLobbyState> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('send_lobby_message', {
    p_lobby: lobbyId,
    p_body: body,
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Không thể gửi tin nhắn.');
  }
  return parseLobbyState(data);
}
