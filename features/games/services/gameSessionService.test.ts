import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createGameSessionService,
  GameSessionError,
  startGameSolo,
  type GameSessionRpcClient,
} from './gameSessionService';

const REQ_ID = '11111111-1111-4111-8111-111111111111';
const SESSION_ID = '22222222-2222-4222-8222-222222222222';
const browserRpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc: browserRpc }) }));
afterEach(() => vi.unstubAllGlobals());

it('prepares sentence puzzles for a new ETS test before starting the clock', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ready: 24, processed: 0 })));
  vi.stubGlobal('fetch', fetchMock);
  browserRpc.mockResolvedValue({ data: SESSION_ID, error: null });
  await startGameSolo({ kind: 'sentence', scope: { type: 'test', testId: REQ_ID }, length: 24, requestId: REQ_ID });
  expect(fetchMock).toHaveBeenCalledWith('/api/games/sentence/prepare', expect.objectContaining({ body: JSON.stringify({ testId: REQ_ID, length: 24 }) }));
});

it('prepares enough dictation clips before creating a timed session', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ready: 5, processed: 0 })));
  vi.stubGlobal('fetch', fetchMock);
  browserRpc.mockResolvedValue({ data: SESSION_ID, error: null });
  expect(await startGameSolo({ kind: 'dictation', scope: { type: 'shared' }, length: 5, requestId: REQ_ID })).toBe(SESSION_ID);
  expect(fetchMock).toHaveBeenCalledWith('/api/games/dictation/prepare', expect.objectContaining({
    body: JSON.stringify({ testId: null, length: 5 }),
  }));
  expect(browserRpc).toHaveBeenCalledWith('start_game_solo', expect.objectContaining({ p_kind: 'dictation' }));
});
it('does not start the timer when alignment is rate limited', async () => {
  browserRpc.mockClear();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Đang đạt giới hạn.' }), { status: 429 })));
  await expect(startGameSolo({ kind: 'dictation', scope: { type: 'shared' }, length: 5, requestId: REQ_ID }))
    .rejects.toThrow('Đang đạt giới hạn.');
  expect(browserRpc).not.toHaveBeenCalled();
});

describe('createGameSessionService', () => {
  it('does not start Gamification work from a legacy game response', async () => {
    const rpc = vi.fn<GameSessionRpcClient['rpc']>().mockResolvedValue({ data: { round: 1, finalized: true, activities: [REQ_ID] }, error: null });
    await createGameSessionService({ rpc }).submitGameAnswer({ sessionId: SESSION_ID, round: 1, answer: 0 });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][0]).toBe('submit_game_answer');
  });
  it('serializes test/collection scope using the server-expected "id" key', async () => {
    const rpc = vi.fn<GameSessionRpcClient['rpc']>().mockResolvedValue({ data: SESSION_ID, error: null });
    const service = createGameSessionService({ rpc });
    const testId = '44444444-4444-4444-8444-444444444444';
    const collectionId = '55555555-5555-4555-8555-555555555555';

    await service.startGameSolo({
      kind: 'grammar',
      scope: { type: 'test', testId },
      length: 10,
      requestId: REQ_ID,
    });
    expect(rpc).toHaveBeenCalledWith('start_game_solo', expect.objectContaining({
      p_scope: { type: 'test', id: testId },
    }));

    await service.startGameSolo({
      kind: 'quiz',
      scope: { type: 'collection', collectionId },
      length: 10,
      requestId: REQ_ID,
    });
    expect(rpc).toHaveBeenCalledWith('start_game_solo', expect.objectContaining({
      p_scope: { type: 'collection', id: collectionId },
    }));
  });

  it('round-trips the session scope returned by get_game_state back into client shape', async () => {
    const testId = '44444444-4444-4444-8444-444444444444';
    const rpc = vi.fn<GameSessionRpcClient['rpc']>().mockResolvedValue({
      data: {
        id: SESSION_ID,
        kind: 'grammar',
        mode: 'solo',
        scope: { type: 'test', id: testId },
        length: 10,
        round: 1,
        serverTime: '2026-12-07T00:00:00Z',
        deadline: null,
        finishedAt: null,
        left: false,
        current: null,
        review: [],
        result: null,
      },
      error: null,
    });
    const service = createGameSessionService({ rpc });
    const state = await service.getGameState(SESSION_ID);
    expect(state.scope).toEqual({ type: 'test', testId });
  });

  it('starts solo session, polls state, submits answer, and leaves session', async () => {
    const rpc = vi.fn<GameSessionRpcClient['rpc']>(async (fn) => {
      if (fn === 'start_game_solo') return { data: SESSION_ID, error: null };
      if (fn === 'get_game_state') {
        return {
          data: {
            id: SESSION_ID,
            kind: 'grammar',
            mode: 'solo',
            length: 10,
            round: 1,
            serverTime: '2026-12-07T00:00:00Z',
            deadline: '2026-12-07T00:00:15Z',
            finishedAt: null,
            left: false,
            current: {
              prompt: { stem: 'Please ___ the form.', options: ['a', 'b', 'c', 'd'] },
              submitted: false,
            },
            review: [],
            result: null,
          },
          error: null,
        };
      }
      if (fn === 'submit_game_answer') {
        return { data: { round: 1, revision: 1, finalized: true }, error: null };
      }
      return { data: null, error: null };
    });

    const service = createGameSessionService({ rpc });
    const id = await service.startGameSolo({
      kind: 'grammar',
      scope: { type: 'shared' },
      length: 10,
      requestId: REQ_ID,
    });
    expect(id).toBe(SESSION_ID);

    const state = await service.getGameState(SESSION_ID);
    expect(state.kind).toBe('grammar');
    expect(state.round).toBe(1);
    expect(state.current?.prompt?.stem).toBe('Please ___ the form.');

    const receipt = await service.submitGameAnswer({
      sessionId: SESSION_ID,
      round: 1,
      answer: 1,
      revision: 1,
    });
    expect(receipt).toEqual({ round: 1, revision: 1, finalized: true, status: undefined });

    await service.leaveGameSession(SESSION_ID);
    expect(rpc).toHaveBeenCalledWith('leave_game_session', { p_session: SESSION_ID });
  });

  it('maps insufficient content and rejects invalid UUIDs', async () => {
    const rpc = vi.fn<GameSessionRpcClient['rpc']>().mockResolvedValue({
      data: null,
      error: { code: 'P0001', message: 'Not enough eligible items' },
    });
    const service = createGameSessionService({ rpc });

    await expect(
      service.startGameSolo({
        kind: 'quiz',
        scope: { type: 'shared' },
        length: 40,
        requestId: REQ_ID,
      }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_CONTENT' });

    await expect(service.getGameState('bad-id')).rejects.toBeInstanceOf(GameSessionError);
  });
});
