'use client';
import { useEffect, useState } from 'react';
import { loadActivityResult } from '../services/gamificationService';
import type { SessionResult } from '../types';

export function useGamificationProgress(reference: string | null, userId: string | null) {
  const [snapshot, setSnapshot] = useState<{ reference: string; owner: string; result: SessionResult } | null>(null);
  useEffect(() => {
    if (!reference || !userId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pending: SessionResult = {
      status: 'pending', reference, asOf: new Date().toISOString(), lessonSaved: true, xp: null,
    };
    setSnapshot({ reference, owner: userId, result: pending });
    async function refresh() {
      let result: SessionResult;
      try {
        result = await loadActivityResult(reference!);
      } catch {
        result = {
          status: 'error', reference, asOf: new Date().toISOString(), lessonSaved: true,
          errorCode: 'NETWORK_UNKNOWN', retryable: false, xp: null,
        };
      }
      if (cancelled) return;
      setSnapshot({ reference: reference!, owner: userId!, result });
      if (result.status !== 'confirmed') timer = setTimeout(refresh, 5000);
    }
    void refresh();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [reference, userId]);
  return snapshot?.reference === reference && snapshot?.owner === userId ? snapshot.result : null;
}
