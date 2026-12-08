import type { GameKind } from '../config/gameCatalog';
import { prepareGameContent } from '../services/gameSessionService';
import { mapLobbyRpcError, parseLobbyState, type GameLobbyState } from './lobbyTypes';

async function getSupabase() {
  const { createClient } = await import('@/lib/supabase/client');
  return createClient();
}

export async function createFriendRoom(kind: GameKind, length: number): Promise<GameLobbyState> {
  if (kind === 'sentence') await prepareGameContent({ kind, length, scope: { type: 'shared' } });
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('create_friend_room', {
    p_kind: kind,
    p_length: length,
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Không thể tạo phòng chơi lúc này.');
  }
  return parseLobbyState(data);
}

export async function joinFriendRoom(code: string): Promise<GameLobbyState> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('join_friend_room', {
    p_code: code.trim().toUpperCase(),
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Không thể tham gia phòng với mã này.');
  }
  return parseLobbyState(data);
}

export async function updateFriendRoomSettings(
  lobbyId: string,
  kind: GameKind,
  length: number,
): Promise<GameLobbyState> {
  if (kind === 'sentence') await prepareGameContent({ kind, length, scope: { type: 'shared' } });
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('update_friend_room_settings', {
    p_lobby: lobbyId,
    p_kind: kind,
    p_length: length,
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Không thể cập nhật cài đặt phòng.');
  }
  return parseLobbyState(data);
}

export async function toggleLobbyReady(
  lobbyId: string,
  ready: boolean,
): Promise<GameLobbyState> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('toggle_lobby_ready', {
    p_lobby: lobbyId,
    p_ready: ready,
  });
  if (error) {
    throw mapLobbyRpcError(error, 'Không thể cập nhật trạng thái sẵn sàng.');
  }
  return parseLobbyState(data);
}

export function buildRoomInviteUrl(code: string, origin?: string): string {
  const cleanCode = code.trim().toUpperCase();
  const base =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/app/games/room/${cleanCode}`;
}
