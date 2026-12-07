export type GameModerationState = 'pending' | 'approved' | 'rejected' | 'hidden' | 'merged';
export type GameModerationFilterState = 'pending' | 'reported' | 'approved' | 'rejected' | 'hidden';
export type GameContentKind = 'vocabulary' | 'grammar' | 'sentence' | 'dictation';
export type GameModerationAction = 'approve' | 'edit' | 'reject' | 'hide' | 'merge';

export interface GameContributionConsent {
  existing: boolean;
  future: boolean;
}

export interface GameContributionPreviewRow {
  cardId: string;
  word: string;
  meaning: string;
  partOfSpeech: string;
  shared: boolean;
}

export interface GameModerationItem {
  itemId: string;
  version: number;
  kind: GameContentKind;
  state: GameModerationState;
  payload: Record<string, unknown>;
  sourceCount: number;
  reports: string[];
}

export type GameContentErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'INVALID_INPUT'
  | 'STALE_VERSION'
  | 'SOURCE_WITHDRAWN'
  | 'INVALID_MERGE_TARGET'
  | 'UNAVAILABLE';

export class GameContentError extends Error {
  readonly code: GameContentErrorCode;

  constructor(code: GameContentErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'GameContentError';
    this.code = code;
  }
}

export interface GameContentRpcError {
  code?: string | null;
  message?: string | null;
}

export interface GameContentRpcClient {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: GameContentRpcError | null }>;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function assertUuid(value: string, label: string): void {
  if (!UUID_PATTERN.test(value)) {
    throw new GameContentError('INVALID_INPUT', `${label} không hợp lệ.`);
  }
}

function mapRpcError(error: GameContentRpcError): GameContentError {
  const code = (error.code ?? '').toUpperCase();
  const message = error.message ?? '';
  const lower = message.toLowerCase();

  if (code === '42501' || lower.includes('insufficient_privilege') || lower.includes('permission denied')) {
    return new GameContentError('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.', { cause: error });
  }
  if (lower.includes('stale moderation version')) {
    return new GameContentError(
      'STALE_VERSION',
      'Mục này vừa được cập nhật bởi phiên khác. Hãy tải lại danh sách để xem bản mới nhất.',
      { cause: error },
    );
  }
  if (lower.includes('source withdrawn')) {
    return new GameContentError('SOURCE_WITHDRAWN', 'Nguồn của mục này đã bị thu hồi.', { cause: error });
  }
  if (lower.includes('invalid merge target')) {
    return new GameContentError(
      'INVALID_MERGE_TARGET',
      'Mục đích để gộp phải là một mục từ vựng đã được duyệt và còn nguồn hợp lệ.',
      { cause: error },
    );
  }
  if (
    lower.includes('invalid') ||
    lower.includes('duplicate choices') ||
    lower.includes('chunks must reconstruct') ||
    lower.includes('bounds required')
  ) {
    return new GameContentError('INVALID_INPUT', message || 'Dữ liệu kiểm duyệt không hợp lệ.', { cause: error });
  }
  return new GameContentError('UNAVAILABLE', message || 'Không thể kết nối máy chủ kho Game lúc này.', {
    cause: error,
  });
}

function mapPreviewRows(data: unknown): GameContributionPreviewRow[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object'))
    .map((row) => ({
      cardId: String(row.card_id ?? ''),
      word: String(row.word ?? ''),
      meaning: String(row.meaning ?? ''),
      partOfSpeech: String(row.part_of_speech ?? ''),
      shared: Boolean(row.shared),
    }));
}

function mapModerationItems(data: unknown): GameModerationItem[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object'))
    .map((row) => ({
      itemId: String(row.item_id ?? ''),
      version: Number(row.version ?? 1),
      kind: (row.kind as GameContentKind) ?? 'vocabulary',
      state: (row.state as GameModerationState) ?? 'pending',
      payload:
        row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
          ? (row.payload as Record<string, unknown>)
          : {},
      sourceCount: Number(row.source_count ?? 0),
      reports: Array.isArray(row.reports)
        ? row.reports.filter((item): item is string => typeof item === 'string')
        : [],
    }));
}

export function createGameContributionService(client: GameContentRpcClient) {
  return {
    async getGameContribution(collectionId: string): Promise<GameContributionConsent> {
      assertUuid(collectionId, 'Bộ từ vựng');
      const { data, error } = await client.rpc('get_game_contribution', {
        p_collection: collectionId,
      });
      if (error) throw mapRpcError(error);
      const raw = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
      return {
        existing: Boolean(raw.existing),
        future: Boolean(raw.future),
      };
    },

    async setGameContribution(
      collectionId: string,
      consent: GameContributionConsent,
    ): Promise<void> {
      assertUuid(collectionId, 'Bộ từ vựng');
      const { error } = await client.rpc('set_game_contribution', {
        p_collection: collectionId,
        p_existing: consent.existing,
        p_future: consent.future,
      });
      if (error) throw mapRpcError(error);
    },

    async previewGameContribution(
      collectionId: string,
      options?: { limit?: number; offset?: number },
    ): Promise<GameContributionPreviewRow[]> {
      assertUuid(collectionId, 'Bộ từ vựng');
      const { data, error } = await client.rpc('preview_game_contribution', {
        p_collection: collectionId,
        p_limit: options?.limit ?? 50,
        p_offset: options?.offset ?? 0,
      });
      if (error) throw mapRpcError(error);
      return mapPreviewRows(data);
    },

    async listGameModerationQueue(options?: {
      state?: GameModerationFilterState;
      limit?: number;
      offset?: number;
    }): Promise<GameModerationItem[]> {
      const { data, error } = await client.rpc('game_moderation_queue', {
        p_state: options?.state ?? 'pending',
        p_limit: options?.limit ?? 50,
        p_offset: options?.offset ?? 0,
      });
      if (error) throw mapRpcError(error);
      return mapModerationItems(data);
    },

    async moderateGameContent(input: {
      itemId: string;
      version: number;
      action: GameModerationAction;
      payload?: Record<string, unknown> | null;
      targetId?: string | null;
    }): Promise<void> {
      assertUuid(input.itemId, 'Mã mục');
      if (input.action === 'merge') {
        if (!input.targetId) {
          throw new GameContentError('INVALID_INPUT', 'Vui lòng nhập mã mục đích để gộp.');
        }
        assertUuid(input.targetId, 'Mã mục đích');
      }
      const { error } = await client.rpc('moderate_game_content', {
        p_item: input.itemId,
        p_version: input.version,
        p_action: input.action,
        p_payload: input.payload ?? null,
        p_target: input.targetId ?? null,
      });
      if (error) throw mapRpcError(error);
    },

    async reportGameContent(itemId: string, reason: string): Promise<void> {
      assertUuid(itemId, 'Mã mục');
      const trimmed = reason.trim();
      if (!trimmed || trimmed.length > 500) {
        throw new GameContentError('INVALID_INPUT', 'Lý do báo lỗi phải từ 1 đến 500 ký tự.');
      }
      const { error } = await client.rpc('report_game_content', {
        p_item: itemId,
        p_reason: trimmed,
      });
      if (error) throw mapRpcError(error);
    },
  };
}

async function getBrowserService() {
  const { createClient } = await import('@/lib/supabase/client');
  return createGameContributionService(createClient());
}

export async function getGameContribution(collectionId: string) {
  return (await getBrowserService()).getGameContribution(collectionId);
}

export async function setGameContribution(collectionId: string, consent: GameContributionConsent) {
  return (await getBrowserService()).setGameContribution(collectionId, consent);
}

export async function previewGameContribution(
  collectionId: string,
  options?: { limit?: number; offset?: number },
) {
  return (await getBrowserService()).previewGameContribution(collectionId, options);
}

export async function listGameModerationQueue(options?: {
  state?: GameModerationFilterState;
  limit?: number;
  offset?: number;
}) {
  return (await getBrowserService()).listGameModerationQueue(options);
}

export async function moderateGameContent(input: {
  itemId: string;
  version: number;
  action: GameModerationAction;
  payload?: Record<string, unknown> | null;
  targetId?: string | null;
}) {
  return (await getBrowserService()).moderateGameContent(input);
}

export async function reportGameContent(itemId: string, reason: string) {
  return (await getBrowserService()).reportGameContent(itemId, reason);
}
