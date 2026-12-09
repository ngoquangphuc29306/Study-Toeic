'use client';
import { useEffect, useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { loadLearningSessionResult } from '../services/gamificationService';
import { createPersonalPreviewService } from '../services/personalPreviewService';
import type { LearningSessionKind, SessionResult } from '../types';

/** Only runs after the learning source is saved; summary failures never resubmit it. */
export function useLearningSessionResult(kind: LearningSessionKind, reference: string | null, userId: string | null,
  enabled: boolean, receipts: readonly string[] | null = null) {
  const { showToast } = useToast();
  const receiptKey = JSON.stringify(receipts);
  const key = JSON.stringify([kind, reference, userId, receiptKey]);
  const [snapshot, setSnapshot] = useState<{ key: string; result: SessionResult } | null>(null);
  const [startedAt] = useState(() => new Date().toISOString());
  useEffect(() => {
    if (!enabled || !reference || !userId) return;
    let cancelled = false;
    let busy = false;
    let finished = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const owner = userId;
    const source = reference;
    const ids = JSON.parse(receiptKey) as string[] | null;
    async function refresh() {
      if (cancelled || busy || finished || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const result = await loadLearningSessionResult(kind, source, ids);
        if (cancelled) return;
        setSnapshot({ key, result });
        if (result.status === 'confirmed') {
          if (result.feedbackReference) {
            if (document.visibilityState !== 'visible') return;
            const feedback = await createPersonalPreviewService(owner).feedback('results', result.feedbackReference).catch(() => null);
            finished = true;
            if (cancelled || !feedback || document.visibilityState !== 'visible') return;
            const parts: string[] = [];
            if (feedback.levels.length) parts.push(`Bạn đã lên Level ${Math.max(...feedback.levels)}`);
            if (feedback.badges.length) parts.push('Bạn vừa mở thêm huy hiệu');
            if (feedback.goals.length) parts.push('Bạn đã hoàn thành mục tiêu học tập');
            if (parts.length) showToast(parts.join(' · '), 'success');
          }
          finished = true;
          return;
        }
      } catch {
        if (cancelled) return;
        setSnapshot({ key, result: { status: 'error', reference: source, asOf: new Date().toISOString(),
          lessonSaved: true, errorCode: 'NETWORK_UNKNOWN', retryable: false, xp: null } });
      } finally { busy = false; }
      if (!cancelled) timer = setTimeout(() => void refresh(), 5000);
    }
    void refresh();
    const visible = () => { if (document.visibilityState === 'visible') { clearTimeout(timer); void refresh(); } };
    document.addEventListener('visibilitychange', visible);
    return () => { cancelled = true; clearTimeout(timer); document.removeEventListener('visibilitychange', visible); };
  }, [enabled, reference, userId, kind, receiptKey, key, showToast]);
  return enabled && reference && userId ? snapshot?.key === key ? snapshot.result
    : { status: 'pending' as const, reference, asOf: startedAt, lessonSaved: true as const, xp: null } : null;
}
