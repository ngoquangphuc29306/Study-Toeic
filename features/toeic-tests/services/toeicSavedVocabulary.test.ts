import { expect, it, vi } from 'vitest';
import { listSavedToeicVocabulary } from './toeicVocabularyAdapter';
const rpc = vi.hoisted(() => ({ result: { data: [] as unknown[], error: null as { message: string } | null } }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ order: async () => rpc.result }) }) }) }) }));
const testId = '11111111-1111-4111-8111-111111111111';
it('maps saved vocabulary and rejects malformed server data', async () => {
  rpc.result = { data: [{ word: 'inventory', meaning_vi: 'hàng tồn kho', part_of_speech: 'noun' }], error: null };
  await expect(listSavedToeicVocabulary(testId)).resolves.toEqual([{ word: 'inventory', meaningVi: 'hàng tồn kho', partOfSpeech: 'noun' }]);
  rpc.result = { data: [{ word: 'inventory', meaning_vi: 42 }], error: null };
  await expect(listSavedToeicVocabulary(testId)).rejects.toMatchObject({ code: 'READ_FAILED' });
  rpc.result = { data: [], error: { message: 'failed' } };
  await expect(listSavedToeicVocabulary(testId)).rejects.toMatchObject({ code: 'READ_FAILED' });
  await expect(listSavedToeicVocabulary('bad-id')).rejects.toMatchObject({ code: 'INVALID_INPUT' });
});
