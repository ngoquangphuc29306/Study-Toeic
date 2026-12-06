'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { listeningRows, type ToeicListeningRow } from '../services/toeicListeningContent';

export function useToeicListeningContent(attemptId: string, questionId: string, enabled: boolean) {
  const key = enabled && attemptId && questionId ? `${attemptId}/${questionId}` : null;
  const [result, setResult] = useState<{ key: string; rows: ToeicListeningRow[]; error: string | null } | null>(null);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    async function load(requestKey: string) {
      try {
        const { data, error } = await createClient().rpc('get_toeic_practice_listening_content', {
          p_attempt_id: attemptId,
          p_question_id: questionId,
        }).abortSignal(controller.signal);
        if (error || !data) throw new Error();
        const rows = listeningRows(data);
        if (!controller.signal.aborted) setResult({ key: requestKey, rows, error: null });
      } catch {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, rows: [], error: 'Không thể tải nội dung nghe.' });
        }
      }
    }
    void load(key);
    return () => controller.abort();
  }, [key, attemptId, questionId]);

  const current = result?.key === key ? result : null;
  return { rows: current?.rows ?? [], loading: Boolean(key && !current), error: current?.error ?? null };
}
