import { afterEach, expect, it, vi } from 'vitest';
import { lookupEnglishDefinition } from './toeicEnglishDefinition';

afterEach(() => vi.unstubAllGlobals());

it('keeps an English definition distinct from a saved Vietnamese meaning', async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json([{
    phonetics: [{ text: '/ə/' }],
    meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'an agreement', example: 'Sign the contract.' }] }],
  }]));
  vi.stubGlobal('fetch', fetcher);
  await expect(lookupEnglishDefinition('contract')).resolves.toMatchObject({
    term: 'contract', definitionLanguage: 'en', phonetic: '/ə/', partOfSpeech: 'noun',
    definitions: ['an agreement'], examples: ['Sign the contract.'],
  });
  expect(fetcher.mock.calls[0][0]).toBe('https://api.dictionaryapi.dev/api/v2/entries/en/contract');
});

it('allows missing dictionary terms to be saved manually and reports provider outages', async () => {
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 })));
  await expect(lookupEnglishDefinition('unknown phrase')).resolves.toMatchObject({ definitions: [] });
  await expect(lookupEnglishDefinition('word')).rejects.toMatchObject({ code: 'LOOKUP_UNAVAILABLE' });
});
