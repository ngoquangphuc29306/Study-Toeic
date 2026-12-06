import type { DictionaryLookupResult } from '../toolContracts';
import { ToeicToolError } from '../toolContracts';

export async function lookupEnglishDefinition(term: string): Promise<DictionaryLookupResult> {
  const empty = { term, definitions: [], examples: [], phonetic: null, partOfSpeech: null };
  const response = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(term), {
    signal: AbortSignal.timeout(4500), redirect: 'error',
  });
  if (response.status === 404) return empty;
  if (response.status === 429) throw new ToeicToolError('LOOKUP_RATE_LIMITED', 'Từ điển đang bận. Hãy thử lại sau.');
  if (!response.ok) throw new ToeicToolError('LOOKUP_UNAVAILABLE', 'Không thể kết nối từ điển.');
  const body: unknown = await response.json();
  const entry = Array.isArray(body) && body[0];
  const meaning = Array.isArray(entry?.meanings) && entry.meanings.find((value: { definitions?: unknown } | null) => Array.isArray(value?.definitions) && value.definitions.length);
  if (!meaning) throw new ToeicToolError('LOOKUP_UNAVAILABLE', 'Từ điển trả về dữ liệu không hợp lệ.');
  const definitions: string[] = [];
  const examples: string[] = [];
  for (const item of meaning.definitions.slice(0, 5)) {
    if (typeof item?.definition === 'string') definitions.push(item.definition);
    if (typeof item?.example === 'string') examples.push(item.example);
  }
  if (!definitions.length) throw new ToeicToolError('LOOKUP_UNAVAILABLE', 'Từ điển trả về dữ liệu không hợp lệ.');
  const phonetic = entry.phonetic || (Array.isArray(entry.phonetics) && entry.phonetics.find((value: { text?: unknown } | null) => typeof value?.text === 'string')?.text);
  return {
    term, definitions, examples, definitionLanguage: 'en',
    phonetic: typeof phonetic === 'string' ? phonetic : null,
    partOfSpeech: typeof meaning.partOfSpeech === 'string' ? meaning.partOfSpeech : null,
  };
}
