import { createClient } from '@/lib/supabase/client';
import type { SynonymPracticeMode, SynonymSessionAnswer } from '../types';

interface PendingUnit {
  key: string;
  vocabularyId: string;
  mode: SynonymPracticeMode;
  answers: string[];
}
const memory = new Map<string, PendingUnit[]>();
const flushing = new Set<string>();
type ReceiptState = { status: 'pending' | 'unavailable' } | { status: 'confirmed'; reference: string };
const outcomes = new Map<string, ReceiptState>();
export const SYNONYM_RECEIPTS_CHANGED = 'easytoeic:synonym-receipts-changed';
function report(owner: string, key: string, state: ReceiptState) {
  outcomes.set(`${owner}:${key}`, state);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(SYNONYM_RECEIPTS_CHANGED, { detail: { ownerId: owner } }));
}
export function getSynonymReceiptProgress(owner: string, keys: readonly string[]) {
  const states = keys.map(key => outcomes.get(`${owner}:${key}`));
  return { receipts: [...new Set(states.flatMap(state => state?.status === 'confirmed' ? [state.reference] : []))],
    pending: states.some(state => !state || state.status === 'pending'), unavailable: states.some(state => state?.status === 'unavailable') };
}
const storageKey = (owner: string) => `easytoeic.synonym.pending.v1:${owner}`;

function read(owner: string): PendingUnit[] {
  if (memory.has(owner)) return memory.get(owner)!;
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(storageKey(owner)) ?? '[]');
    if (Array.isArray(stored)) {
      const valid = stored.filter(item => item && typeof item.key === 'string'
        && typeof item.vocabularyId === 'string' && Array.isArray(item.answers)
        && item.answers.every((answer: unknown) => typeof answer === 'string'));
      memory.set(owner, valid);
      return valid;
    }
  } catch { /* Unavailable storage must not block the lesson. */ }
  return [];
}
function persist(owner: string, pending: PendingUnit[]) {
  memory.set(owner, pending);
  try {
    if (pending.length) sessionStorage.setItem(storageKey(owner), JSON.stringify(pending));
    else sessionStorage.removeItem(storageKey(owner));
  } catch { /* Keep the in-memory queue and still attempt delivery. */ }
}

export async function flushSynonymReceipts(expectedOwner: string): Promise<void> {
  const client = createClient();
  const { data } = await client.auth.getSession();
  const owner = data.session?.user.id;
  if (!owner || owner !== expectedOwner || flushing.has(owner)) return;
  flushing.add(owner);
  try {
    const attempted = new Set<string>();
    while (true) {
      const unit = read(owner).find(item => !attempted.has(item.key));
      if (!unit) break;
      attempted.add(unit.key);
      if ((await client.auth.getSession()).data.session?.user.id !== owner) return;
      const opened = await client.rpc('open_study_session', {
        p_client_session_key: unit.key, p_feature: 'synonym', p_source_key: unit.vocabularyId,
      });
      if (opened.error) {
        if (opened.error.code === '42501' || opened.error.code === '22023') {
          persist(owner, read(owner).filter(item => item.key !== unit.key));
          report(owner, unit.key, { status: 'unavailable' });
        }
        continue;
      }
      if ((await client.auth.getSession()).data.session?.user.id !== owner) return;
      const saved = await client.rpc('confirm_synonym_unit', {
        p_session_id: opened.data.sessionId, p_vocabulary_id: unit.vocabularyId,
        p_mode: unit.mode, p_answers: unit.answers,
      });
      if (saved.error) {
        if (saved.error.code === '42501' || saved.error.code === '22023') {
          persist(owner, read(owner).filter(item => item.key !== unit.key));
          report(owner, unit.key, { status: 'unavailable' });
        }
        continue;
      }
      if (typeof saved.data?.reference !== 'string' || !/^[0-9a-f-]{36}$/i.test(saved.data.reference)) continue;
      persist(owner, read(owner).filter(item => item.key !== unit.key));
      report(owner, unit.key, { status: 'confirmed', reference: saved.data.reference });
      await client.rpc('process_learning_activity', { p_reference: saved.data.reference });
    }
  } finally { flushing.delete(owner); }
}

export async function saveSynonymReceipt(expectedOwner: string, mode: SynonymPracticeMode, answer: SynonymSessionAnswer, key: string) {
  const client = createClient();
  const { data } = await client.auth.getSession();
  const owner = data.session?.user.id;
  if (!owner || owner !== expectedOwner) return;
  if (!answer.userAnswers.length) { report(owner, key, { status: 'unavailable' }); return; }
  if (outcomes.get(`${owner}:${key}`)?.status === 'confirmed') return;
  report(owner, key, { status: 'pending' });
  const pending = read(owner);
  if (!pending.some(item => item.key === key)) {
    persist(owner, [...pending, { key, vocabularyId: answer.vocabularyId, mode, answers: answer.userAnswers }]);
  }
  await flushSynonymReceipts(owner);
}
