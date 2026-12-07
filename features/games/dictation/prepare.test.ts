import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { rpcMock, singleMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  singleMock: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: rpcMock,
    from: () => ({ select: () => ({ eq: () => ({ single: singleMock }) }) }),
  }),
}));

vi.mock('../../toeic-tests/server/r2Media.ts', () => ({
  createR2MediaClient: () => ({ sign: vi.fn().mockResolvedValue(SIGNED_AUDIO_URL) }),
  r2MediaKey: (folder: string, source: string) => `${folder}/${source}`,
}));

import { prepareDictation } from './prepare';

const SIGNED_AUDIO_URL = 'https://r2.example.com/signed-clip.mp3';
const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

function audioResponse() {
  return new Response(new ArrayBuffer(100), {
    status: 200,
    headers: { 'content-length': '100', etag: '"abc"' },
  });
}

function groqResponse() {
  return new Response(JSON.stringify({ words: [], duration: 5 }), { status: 200 });
}

describe('prepareDictation', () => {
  beforeEach(() => {
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role-key');
    vi.stubEnv('GROQ_API_KEY', 'groq-key');
    singleMock.mockResolvedValue({
      data: { media_folder: 'folder', status: 'published', source: 'ETS' },
      error: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('downloads and transcribes a shared clip only once, even when two leased sentences come from it', async () => {
    const candidateA = { id: 'item-a', version: 1, transcript: 'Thanks for calling.', audioPath: 'clip.mp3', testId: 'test-1' };
    const candidateB = { id: 'item-b', version: 1, transcript: 'Please hold the line.', audioPath: 'clip.mp3', testId: 'test-1' };

    rpcMock.mockImplementation(async (fn: string) => {
      if (fn === 'game_dictation_alignment_work') {
        return { data: { ready: 0, candidates: [candidateA, candidateB] }, error: null };
      }
      if (fn === 'game_dictation_audio_cache') return { data: null, error: null };
      if (fn === 'game_dictation_alignment_related') return { data: [candidateA, candidateB], error: null };
      if (fn === 'game_dictation_alignment_save_batch') return { data: 2, error: null };
      if (fn === 'game_dictation_alignment_ready') return { data: 2, error: null };
      return { data: null, error: null };
    });

    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url === SIGNED_AUDIO_URL) return audioResponse();
      if (url === GROQ_URL) return groqResponse();
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    await prepareDictation('test-1', 2, true);

    const audioCalls = fetchMock.mock.calls.filter(([input]) => String(input) === SIGNED_AUDIO_URL);
    const groqCalls = fetchMock.mock.calls.filter(([input]) => String(input) === GROQ_URL);
    expect(audioCalls).toHaveLength(1);
    expect(groqCalls).toHaveLength(1);

    const relatedCalls = rpcMock.mock.calls.filter(([fn]) => fn === 'game_dictation_alignment_related');
    expect(relatedCalls).toHaveLength(1);
  });

  it('still downloads two clips when two leased sentences come from different audio files', async () => {
    const candidateA = { id: 'item-a', version: 1, transcript: 'Thanks for calling.', audioPath: 'clip-1.mp3', testId: 'test-1' };
    const candidateB = { id: 'item-b', version: 1, transcript: 'Please hold the line.', audioPath: 'clip-2.mp3', testId: 'test-1' };

    rpcMock.mockImplementation(async (fn: string) => {
      if (fn === 'game_dictation_alignment_work') {
        return { data: { ready: 0, candidates: [candidateA, candidateB] }, error: null };
      }
      if (fn === 'game_dictation_audio_cache') return { data: null, error: null };
      if (fn === 'game_dictation_alignment_related') return { data: [], error: null };
      if (fn === 'game_dictation_alignment_save_batch') return { data: 1, error: null };
      if (fn === 'game_dictation_alignment_ready') return { data: 2, error: null };
      return { data: null, error: null };
    });

    const audioUrls = ['https://r2.example.com/signed-clip-1.mp3', 'https://r2.example.com/signed-clip-2.mp3'];
    let signCallCount = 0;
    const r2Module = await import('../../toeic-tests/server/r2Media.ts');
    vi.spyOn(r2Module, 'createR2MediaClient').mockReturnValue({
      sign: vi.fn(async () => audioUrls[signCallCount++ % audioUrls.length]!),
    } as unknown as ReturnType<typeof r2Module.createR2MediaClient>);

    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (audioUrls.includes(url)) return audioResponse();
      if (url === GROQ_URL) return groqResponse();
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    await prepareDictation('test-1', 2, true);

    const audioCalls = fetchMock.mock.calls.filter(([input]) => audioUrls.includes(String(input)));
    expect(audioCalls).toHaveLength(2);
  });

  it('without AI access, only reports the already-aligned count and never leases or calls Groq', async () => {
    rpcMock.mockImplementation(async (fn: string) => {
      if (fn === 'game_dictation_alignment_ready') return { data: 3, error: null };
      throw new Error(`Unexpected rpc: ${fn}`);
    });
    const fetchMock = vi.fn(async (input: string | URL) => {
      throw new Error(`Unexpected fetch: ${String(input)}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    // The mock implementation above throws on any RPC other than
    // game_dictation_alignment_ready, so reaching this result already proves
    // game_dictation_alignment_work (and therefore any lease/Groq call) never ran.
    const result = await prepareDictation('test-1', 5, false);

    expect(result).toEqual({ ready: 3, processed: 0 });
    expect(rpcMock).toHaveBeenCalledWith('game_dictation_alignment_ready', { p_test: 'test-1' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
