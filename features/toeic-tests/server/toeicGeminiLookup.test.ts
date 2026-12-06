import { afterEach, expect, it, vi } from 'vitest';
import { lookupToeicAI } from './toeicGeminiLookup';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const lesson = {meaning:'đã sửa đổi',pos:'adjective',us:'',uk:'',tip:'',phrases:[],synonyms:[],antonyms:[],family:[],example:[]};

it('falls back in order after quota and malformed data and keeps the lesson contract', async () => {
  vi.stubEnv('GEMINI_API_KEY','gemini-test'); vi.stubEnv('GROQ_API_KEY','groq-test'); vi.stubEnv('OPENROUTER_API_KEY','router-test');
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(null,{status:429}))
    .mockResolvedValueOnce(Response.json({choices:[{message:{content:'{}'}}]}))
    .mockResolvedValueOnce(Response.json({choices:[{message:{content:JSON.stringify(lesson)}}]}));
  vi.stubGlobal('fetch',fetcher);
  await expect(lookupToeicAI('revised','revised schedule')).resolves.toMatchObject({lesson});
  expect(fetcher.mock.calls.map(call=>call[0])).toEqual([
    expect.stringContaining('generativelanguage.googleapis.com'),
    'https://api.groq.com/openai/v1/chat/completions','https://openrouter.ai/api/v1/chat/completions']);
  expect(JSON.parse(fetcher.mock.calls[2][1].body).model).toBe('openrouter/free');
});

it('skips providers without keys and reports exhausted sources', async () => {
  vi.stubEnv('GEMINI_API_KEY','');vi.stubEnv('GROQ_API_KEY','groq-test');vi.stubEnv('OPENROUTER_API_KEY','');
  const fetcher=vi.fn().mockRejectedValue(new Error('timeout'));
  vi.stubGlobal('fetch',fetcher);
  await expect(lookupToeicAI('revised')).rejects.toMatchObject({code:'LOOKUP_UNAVAILABLE'});
  expect(fetcher).toHaveBeenCalledTimes(1);
});
