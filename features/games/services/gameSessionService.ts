import type { GameKind, GameMode } from '../config/gameCatalog';

export type GameSourceScope =
  | { type: 'shared' }
  | { type: 'test'; testId: string }
  | { type: 'collection'; collectionId: string };

export interface GameCurrentRound {
  hidden?: boolean;
  prompt?: Record<string, unknown>;
  answer?: unknown;
  revision?: number | null;
  submitted?: boolean;
}

export interface GameReviewRound {
  round: number;
  accuracy: number;
  points: number;
  hidden?: boolean;
  prompt?: Record<string, unknown>;
  answerKey?: unknown;
  answer?: unknown;
  explanation?: string | null;
}

export interface GameSessionResult {
  status: 'completed' | 'abandoned';
  score: number;
  correct: number;
}

export interface GameSessionPlayer {
  userId: string;
  displayName: string;
  avatarPath?: string | null;
  isMe: boolean;
  left: boolean;
  score: number;
}

export interface GameSessionState {
  id: string;
  kind: GameKind;
  mode: GameMode;
  scope: GameSourceScope;
  length: number;
  round: number;
  serverTime: string;
  startsAt?: string | null;
  deadline: string | null;
  finishedAt: string | null;
  left: boolean;
  current: GameCurrentRound | null;
  review: GameReviewRound[];
  result: GameSessionResult | null;
  players?: GameSessionPlayer[];
}

export interface SubmitGameAnswerReceipt {
  round: number;
  revision?: number;
  finalized?: boolean;
  status?: 'not_open' | 'closed' | 'hidden';
}

export type GameSessionErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'INVALID_INPUT'
  | 'INSUFFICIENT_CONTENT'
  | 'UNAVAILABLE';

export class GameSessionError extends Error {
  readonly code: GameSessionErrorCode;

  constructor(code: GameSessionErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'GameSessionError';
    this.code = code;
  }
}

export interface GameSessionRpcError {
  code?: string | null;
  message?: string | null;
}

export interface GameSessionRpcClient {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: GameSessionRpcError | null }>;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function assertUuid(value: string, label: string): void {
  if (!UUID_PATTERN.test(value)) {
    throw new GameSessionError('INVALID_INPUT', `${label} không hợp lệ.`);
  }
}

function mapRpcError(error: GameSessionRpcError): GameSessionError {
  const code = (error.code ?? '').toUpperCase();
  const message = error.message ?? '';
  const lower = message.toLowerCase();

  if (code === '42501' || lower.includes('insufficient_privilege') || lower.includes('permission denied')) {
    return new GameSessionError('FORBIDDEN', 'Bạn không có quyền truy cập ván chơi này.', { cause: error });
  }
  if (lower.includes('insufficient') || lower.includes('not enough') || lower.includes('no eligible')) {
    return new GameSessionError(
      'INSUFFICIENT_CONTENT',
      'Nguồn học liệu hiện chưa đủ số mục cho mức độ dài này. Hãy chọn mức ngắn hơn hoặc đổi sang Kho chung.',
      { cause: error },
    );
  }
  if (code === '22023' || lower.includes('invalid')) {
    return new GameSessionError('INVALID_INPUT', 'Cấu hình ván chơi không hợp lệ.', { cause: error });
  }
  return new GameSessionError('UNAVAILABLE', message || 'Không thể kết nối máy chủ Game lúc này.', {
    cause: error,
  });
}

function serializeScope(scope: GameSourceScope): Record<string, unknown> {
  if (scope.type === 'test') {
    assertUuid(scope.testId, 'Mã đề thi');
    return { type: 'test', id: scope.testId };
  }
  if (scope.type === 'collection') {
    assertUuid(scope.collectionId, 'Bộ từ vựng');
    return { type: 'collection', id: scope.collectionId };
  }
  return { type: 'shared' };
}

function parseScope(raw: unknown): GameSourceScope {
  if (raw && typeof raw === 'object') {
    const r = raw as Record<string, unknown>;
    if (r.type === 'test' && typeof r.id === 'string') return { type: 'test', testId: r.id };
    if (r.type === 'collection' && typeof r.id === 'string') {
      return { type: 'collection', collectionId: r.id };
    }
  }
  return { type: 'shared' };
}

function mapSessionState(data: unknown): GameSessionState {
  if (!data || typeof data !== 'object') {
    throw new GameSessionError('UNAVAILABLE', 'Dữ liệu trạng thái ván chơi không hợp lệ.');
  }
  const raw = data as Record<string, unknown>;
  const currentRaw =
    raw.current && typeof raw.current === 'object' ? (raw.current as Record<string, unknown>) : null;
  const resultRaw =
    raw.result && typeof raw.result === 'object' ? (raw.result as Record<string, unknown>) : null;
  const reviewRaw = Array.isArray(raw.review) ? raw.review : [];

  return {
    id: String(raw.id ?? ''),
    kind: (raw.kind as GameKind) ?? 'grammar',
    mode: (raw.mode as GameMode) ?? 'solo',
    scope: parseScope(raw.scope),
    length: Number(raw.length ?? 0),
    round: Number(raw.round ?? 1),
    serverTime: String(raw.serverTime ?? new Date().toISOString()),
    startsAt: typeof raw.startsAt === 'string' ? raw.startsAt : null,
    deadline: typeof raw.deadline === 'string' ? raw.deadline : null,
    finishedAt: typeof raw.finishedAt === 'string' ? raw.finishedAt : null,
    left: Boolean(raw.left),
    current: currentRaw
      ? {
          hidden: Boolean(currentRaw.hidden),
          prompt:
            currentRaw.prompt && typeof currentRaw.prompt === 'object'
              ? (currentRaw.prompt as Record<string, unknown>)
              : undefined,
          answer: currentRaw.answer,
          revision: typeof currentRaw.revision === 'number' ? currentRaw.revision : null,
          submitted: Boolean(currentRaw.submitted),
        }
      : null,
    review: reviewRaw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        round: Number(item.round ?? 0),
        accuracy: Number(item.accuracy ?? 0),
        points: Number(item.points ?? 0),
        hidden: Boolean(item.hidden),
        prompt:
          item.prompt && typeof item.prompt === 'object'
            ? (item.prompt as Record<string, unknown>)
            : undefined,
        answerKey: item.answerKey,
        answer: item.answer,
        explanation: typeof item.explanation === 'string' ? item.explanation : null,
      })),
    result: resultRaw
      ? {
          status: resultRaw.status === 'abandoned' ? 'abandoned' : 'completed',
          score: Number(resultRaw.score ?? 0),
          correct: Number(resultRaw.correct ?? 0),
        }
      : null,
    players: Array.isArray(raw.players)
      ? (raw.players as Record<string, unknown>[]).map((p) => ({
          userId: String(p.userId ?? ''),
          displayName: String(p.displayName ?? 'Người chơi'),
          avatarPath: typeof p.avatarPath === 'string' ? p.avatarPath : null,
          isMe: Boolean(p.isMe),
          left: Boolean(p.left),
          score: Number(p.score ?? 0),
        }))
      : undefined,
  };
}

export function createGameSessionService(client: GameSessionRpcClient) {
  return {
    async startGameSolo(input: {
      kind: GameKind;
      scope: GameSourceScope;
      length: number;
      requestId: string;
    }): Promise<string> {
      assertUuid(input.requestId, 'Mã yêu cầu');
      if (!Number.isInteger(input.length) || input.length < 1 || input.length > 40) {
        throw new GameSessionError('INVALID_INPUT', 'Độ dài ván không hợp lệ.');
      }
      const { data, error } = await client.rpc('start_game_solo', {
        p_kind: input.kind,
        p_scope: serializeScope(input.scope),
        p_length: input.length,
        p_request: input.requestId,
      });
      if (error) throw mapRpcError(error);
      const sessionId = typeof data === 'string' ? data : '';
      if (!UUID_PATTERN.test(sessionId)) {
        throw new GameSessionError('UNAVAILABLE', 'Máy chủ không trả về mã ván hợp lệ.');
      }
      return sessionId;
    },

    async getGameState(sessionId: string): Promise<GameSessionState> {
      assertUuid(sessionId, 'Mã ván chơi');
      const { data, error } = await client.rpc('get_game_state', {
        p_session: sessionId,
      });
      if (error) throw mapRpcError(error);
      return mapSessionState(data);
    },

    async submitGameAnswer(input: {
      sessionId: string;
      round: number;
      answer: unknown;
      revision?: number;
    }): Promise<SubmitGameAnswerReceipt> {
      assertUuid(input.sessionId, 'Mã ván chơi');
      const { data, error } = await client.rpc('submit_game_answer', {
        p_session: input.sessionId,
        p_round: input.round,
        p_answer: input.answer,
        p_revision: input.revision ?? 1,
      });
      if (error) throw mapRpcError(error);
      const raw = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
      if (Array.isArray(raw.activities) && typeof raw.activities[0] === 'string') {
        void Promise.resolve(client.rpc('process_learning_activity', { p_reference: raw.activities[0] }))
          .catch(() => undefined);
      }
      return {
        round: Number(raw.round ?? input.round),
        revision: typeof raw.revision === 'number' ? raw.revision : undefined,
        finalized: typeof raw.finalized === 'boolean' ? raw.finalized : undefined,
        status:
          raw.status === 'not_open' || raw.status === 'closed' || raw.status === 'hidden'
            ? raw.status
            : undefined,
      };
    },

    async leaveGameSession(sessionId: string): Promise<void> {
      assertUuid(sessionId, 'Mã ván chơi');
      const { error } = await client.rpc('leave_game_session', {
        p_session: sessionId,
      });
      if (error) throw mapRpcError(error);
    },
  };
}

async function getBrowserService() {
  const { createClient } = await import('@/lib/supabase/client');
  return createGameSessionService(createClient());
}

export async function prepareGameContent(input: {
  kind: GameKind;
  scope: GameSourceScope;
  length: number;
}) {
  if (input.kind === 'dictation' || input.kind === 'sentence') {
    const testId = input.scope.type === 'test' ? input.scope.testId : null;
    const deadline = Date.now() + 100_000;
    let ready = false;
    while (Date.now() < deadline) {
      const response = await fetch(`/api/games/${input.kind === 'sentence' ? 'sentence' : 'dictation'}/prepare`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testId, length: input.length }), signal: AbortSignal.timeout(55000),
      });
      const result = await response.json();
      if (!response.ok) throw new GameSessionError('UNAVAILABLE', result.message ?? 'Chưa chuẩn bị được học liệu.');
      if (result.ready >= input.length) { ready = true; break; }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    if (!ready) throw new GameSessionError('UNAVAILABLE', 'Học liệu đang được chuẩn bị và lưu lại. Vui lòng thử lại sau ít phút.');
  }
}

export async function startGameSolo(input: {
  kind: GameKind; scope: GameSourceScope; length: number; requestId: string;
}) {
  await prepareGameContent(input);
  return (await getBrowserService()).startGameSolo(input);
}

export async function getGameState(sessionId: string) {
  return (await getBrowserService()).getGameState(sessionId);
}

export async function submitGameAnswer(input: {
  sessionId: string;
  round: number;
  answer: unknown;
  revision?: number;
}) {
  return (await getBrowserService()).submitGameAnswer(input);
}

export async function leaveGameSession(sessionId: string) {
  return (await getBrowserService()).leaveGameSession(sessionId);
}
