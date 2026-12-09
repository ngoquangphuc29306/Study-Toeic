import type { AppCoreData } from '@/services/appDataService';

// One browser-owned snapshot; no persistence, server cache, or multi-account history.
let saved: { ownerId: string; core: AppCoreData; savedAt: number } | null = null;
const writes = new Map<string, number>();
export const NAVIGATION_DATA_CHANGED = 'easytoeic:learning-data-updated';
export function saveNavigationSnapshot(ownerId: string, core: AppCoreData, savedAt: number) {
  if (typeof window !== 'undefined' && !writes.has(ownerId)) saved = { ownerId, core, savedAt };
}
export function readNavigationSnapshot(ownerId: string, now = Date.now()) {
  if (typeof window === 'undefined' || !saved || saved.ownerId !== ownerId || writes.has(ownerId)) return null;
  const day = (at: number) => new Date(at).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  if (now < saved.savedAt || now - saved.savedAt >= 5 * 60 * 1000 || day(now) !== day(saved.savedAt)) { saved = null; return null; }
  return saved;
}
export function clearNavigationSnapshot(ownerId?: string) {
  if (!ownerId || saved?.ownerId === ownerId) saved = null;
}
export async function runNavigationMutation<T>(ownerId: string, action: () => Promise<T>, notify = () => true): Promise<T> {
  if (process.env.NODE_ENV === 'production') return action();
  clearNavigationSnapshot(ownerId); writes.set(ownerId, (writes.get(ownerId) ?? 0) + 1);
  try { return await action(); }
  finally {
    const pending = (writes.get(ownerId) ?? 1) - 1;
    if (pending) writes.set(ownerId, pending); else writes.delete(ownerId);
    clearNavigationSnapshot(ownerId);
    if (typeof window !== 'undefined' && notify()) window.dispatchEvent(new CustomEvent(NAVIGATION_DATA_CHANGED, { detail: { ownerId } }));
  }
}
