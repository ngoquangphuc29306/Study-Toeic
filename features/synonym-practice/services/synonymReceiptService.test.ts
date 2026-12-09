// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
const mocked = vi.hoisted(() => ({ owner: '', rpc: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc: mocked.rpc,
  auth: { getSession: async () => ({ data: { session: { user: { id: mocked.owner } } } }) } }) }));
import { saveSynonymReceipt, getSynonymReceiptProgress, flushSynonymReceipts } from './synonymReceiptService';
const answer = { vocabularyId: 'word', word: 'start', userAnswers: ['begin'], correctAnswers: ['begin'], isCorrect: true };
beforeEach(() => { mocked.owner = crypto.randomUUID(); mocked.rpc.mockReset(); sessionStorage.clear(); });
it('keeps source saves pending until acknowledgement and scopes references by owner', async () => {
  const owner = mocked.owner, key = crypto.randomUUID(), reference = crypto.randomUUID();
  let finish!: (value: unknown) => void;
  mocked.rpc.mockImplementation((name: string) => name === 'open_study_session' ? Promise.resolve({ data: { sessionId: 'session' } })
    : name === 'confirm_synonym_unit' ? new Promise(yes => { finish = yes; }) : Promise.resolve({ data: null }));
  const saving = saveSynonymReceipt(owner, 'typing', answer, key);
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  expect(getSynonymReceiptProgress(owner, [key])).toEqual({ receipts: [], pending: true, unavailable: false });
  finish({ data: { reference }, error: null }); await saving;
  expect(getSynonymReceiptProgress(owner, [key])).toEqual({ receipts: [reference], pending: false, unavailable: false });
  expect(getSynonymReceiptProgress('someone-else', [key]).receipts).toEqual([]);
});
it('distinguishes a rejected source from a transient retry without inventing zero XP', async () => {
  const owner = mocked.owner, key = crypto.randomUUID();
  mocked.rpc.mockResolvedValueOnce({ data: null, error: { code: 'NETWORK' } });
  await saveSynonymReceipt(owner, 'typing', answer, key);
  expect(getSynonymReceiptProgress(owner, [key]).pending).toBe(true);
  mocked.rpc.mockResolvedValueOnce({ data: null, error: { code: '42501' } });
  await flushSynonymReceipts(owner);
  expect(getSynonymReceiptProgress(owner, [key])).toEqual({ receipts: [], pending: false, unavailable: true });
});
