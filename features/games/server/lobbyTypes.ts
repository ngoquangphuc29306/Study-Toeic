import type { GameKind } from '../config/gameCatalog';

export type LobbyMode = 'quick' | 'friends';
export type LobbyStatus = 'waiting' | 'countdown' | 'started' | 'closed';

export interface LobbyMember {
  userId: string;
  displayName: string;
  avatarPath?: string | null;
  ready: boolean;
  isHost: boolean;
  isMe: boolean;
  joinedAt: string;
}

export interface LobbyMessage {
  id: string;
  userId: string;
  displayName: string;
  body: string;
  createdAt: string;
}

export interface GameLobbyState {
  id: string;
  mode: LobbyMode;
  code: string | null;
  kind: GameKind;
  length: number;
  hostId: string;
  status: LobbyStatus;
  version: number;
  countdownEndsAt: string | null;
  sessionId: string | null;
  serverTime: string;
  members: LobbyMember[];
  messages: LobbyMessage[];
}

export const QUICK_CHAT_PRESETS = [
  'Chào cả nhà!',
  'Bắt đầu ngay đi!',
  'Chờ thêm chút nhé',
] as const;

export function mapLobbyRpcError(
  error: { code?: string | null; message?: string | null } | null | undefined,
  fallback: string,
): Error {
  const message = error?.message ?? '';
  const lower = message.toLowerCase();
  if (lower.includes('insufficient') || lower.includes('not enough') || lower.includes('no eligible')) {
    return new Error(
      'Nguồn học liệu hiện chưa đủ số mục cho mức độ dài này. Hãy chọn mức ngắn hơn hoặc đổi sang Kho chung.',
    );
  }
  return new Error(message || fallback);
}

export function parseLobbyState(raw: unknown): GameLobbyState {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Dữ liệu phòng chờ không hợp lệ.');
  }
  const obj = raw as Record<string, unknown>;
  return {
    id: String(obj.id ?? ''),
    mode: obj.mode === 'friends' ? 'friends' : 'quick',
    code: typeof obj.code === 'string' && obj.code.trim() ? obj.code.trim() : null,
    kind: (typeof obj.kind === 'string' ? obj.kind : 'grammar') as GameKind,
    length: Number(obj.length ?? 10),
    hostId: String(obj.hostId ?? ''),
    status: (typeof obj.status === 'string' ? obj.status : 'waiting') as LobbyStatus,
    version: Number(obj.version ?? 1),
    countdownEndsAt: typeof obj.countdownEndsAt === 'string' ? obj.countdownEndsAt : null,
    sessionId: typeof obj.sessionId === 'string' ? obj.sessionId : null,
    serverTime: typeof obj.serverTime === 'string' ? obj.serverTime : new Date().toISOString(),
    members: Array.isArray(obj.members) ? (obj.members as LobbyMember[]) : [],
    messages: Array.isArray(obj.messages) ? (obj.messages as LobbyMessage[]) : [],
  };
}
