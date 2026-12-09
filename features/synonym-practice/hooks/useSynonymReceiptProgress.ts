'use client';
import { useEffect, useState } from 'react';
import { flushSynonymReceipts, getSynonymReceiptProgress, SYNONYM_RECEIPTS_CHANGED } from '../services/synonymReceiptService';

export function useSynonymReceiptProgress(owner: string | null, keys: readonly string[], enabled: boolean) {
  const keysJson = JSON.stringify(keys);
  const key = JSON.stringify([owner, keysJson]);
  const [snapshot, setSnapshot] = useState<{ key: string; value: ReturnType<typeof getSynonymReceiptProgress> } | null>(null);
  useEffect(() => {
    if (!enabled || !owner) return;
    let active = true;
    const ids = JSON.parse(keysJson) as string[];
    const update = () => {
      if (!active) return;
      const value = getSynonymReceiptProgress(owner, ids);
      setSnapshot(previous => previous?.key === key && JSON.stringify(previous.value) === JSON.stringify(value) ? previous : { key, value });
    };
    const retry = () => {
      update();
      if (getSynonymReceiptProgress(owner, ids).pending && navigator.onLine)
        void flushSynonymReceipts(owner).then(update).catch(() => undefined);
    };
    const changed = (event: Event) => {
      if ((event as CustomEvent<{ ownerId: string }>).detail?.ownerId === owner) update();
    };
    window.addEventListener(SYNONYM_RECEIPTS_CHANGED, changed);
    window.addEventListener('online', retry);
    retry();
    const timer = setInterval(retry, 5000);
    return () => { active = false; clearInterval(timer); window.removeEventListener('online', retry);
      window.removeEventListener(SYNONYM_RECEIPTS_CHANGED, changed); };
  }, [enabled, owner, keysJson, key]);
  return enabled && snapshot?.key === key ? snapshot.value : { receipts: [], pending: enabled && keys.length > 0, unavailable: false };
}
