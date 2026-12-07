import type { GameKind } from '../config/gameCatalog';

export type GameInvitePref = 'quiet' | 'always' | 'off';
export type GamePresenceActivity = 'idle' | 'practice' | 'exam' | 'game';

export interface GameInvitationItem {
  id: string;
  lobbyId: string;
  mode: 'quick' | 'friends';
  code: string | null;
  kind: GameKind;
  length: number;
  inviterName: string;
  inviterAvatarPath: string | null;
  expiresAt: string;
  serverTime: string;
}

export interface RespondInvitationResult {
  accepted: boolean;
  mode?: 'quick' | 'friends';
  code?: string | null;
  kind?: GameKind;
  length?: number;
  lobbyId?: string;
}

async function getSupabase() {
  const { createClient } = await import('@/lib/supabase/client');
  return createClient();
}

export async function getGameInvitePref(): Promise<GameInvitePref> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('get_game_invite_pref');
  if (error) return 'quiet';
  if (data === 'always' || data === 'off' || data === 'quiet') return data;
  return 'quiet';
}

export async function setGameInvitePref(pref: GameInvitePref): Promise<GameInvitePref> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('set_game_invite_pref', { p_pref: pref });
  if (error) throw new Error(error.message || 'Không thể lưu cài đặt lời mời.');
  if (data === 'always' || data === 'off' || data === 'quiet') return data;
  return pref;
}

export async function heartbeatGamePresence(
  tabId: string,
  activity: GamePresenceActivity,
): Promise<void> {
  const supabase = await getSupabase();
  await supabase.rpc('heartbeat_game_presence', {
    p_tab_id: tabId,
    p_activity: activity,
  });
}

export async function sendGameInvitations(lobbyId: string): Promise<number> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('send_game_invitations', {
    p_lobby: lobbyId,
  });
  if (error) throw new Error(error.message || 'Không thể gửi lời mời lúc này.');
  return typeof data === 'number' ? data : 0;
}

export async function pollGameInvitations(): Promise<GameInvitationItem[]> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('poll_game_invitations');
  if (error || !Array.isArray(data)) return [];
  return data as GameInvitationItem[];
}

export async function respondGameInvitation(
  invitationId: string,
  accept: boolean,
): Promise<RespondInvitationResult> {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc('respond_game_invitation', {
    p_invitation: invitationId,
    p_accept: accept,
  });
  if (error) throw new Error(error.message || 'Lời mời không còn hiệu lực.');
  return (data ?? { accepted: false }) as RespondInvitationResult;
}

/**
 * Classifies the current Next.js pathname into presence activity so exam/practice
 * tabs are never interrupted when the user has `quiet` mode enabled (Plan 15.1).
 */
export function inferPresenceActivity(pathname: string): GamePresenceActivity {
  if (/\/toeic-tests\/.*\/exam|\/exam\b/i.test(pathname)) return 'exam';
  if (/\/toeic-tests\/|\/practice|\/flashcard/i.test(pathname)) return 'practice';
  if (/\/app\/games\/play\//i.test(pathname)) return 'game';
  return 'idle';
}
