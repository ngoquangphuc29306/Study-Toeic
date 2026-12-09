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
        }
        continue;
      }
      persist(owner, read(owner).filter(item => item.key !== unit.key));
      await client.rpc('process_learning_activity', { p_reference: saved.data.reference });
    }
  } finally { flushing.delete(owner); }
}

export async function saveSynonymReceipt(expectedOwner: string, mode: SynonymPracticeMode, answer: SynonymSessionAnswer, key: string) {
  const client = createClient();
  const { data } = await client.auth.getSession();
  const owner = data.session?.user.id;
  if (!owner || owner !== expectedOwner || !answer.userAnswers.length) return;
  const pending = read(owner);
  if (!pending.some(item => item.key === key)) {
    persist(owner, [...pending, { key, vocabularyId: answer.vocabularyId, mode, answers: answer.userAnswers }]);
  }
  await flushSynonymReceipts(owner);
}
