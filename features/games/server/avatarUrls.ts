import { createClient } from '@/lib/supabase/client';

const cache = new Map<string, { url: string; expires: number }>();
const pending = new Map<string, Promise<void>>();
let owner: string | null = null;
let generation = 0;

export function invalidateAvatarUrls(path?: string) {
  if (path) { cache.delete(path); pending.delete(path); }
  else { cache.clear(); pending.clear(); generation++; }
}

/** URLs remain in memory and renew before the one-hour signature expires. */
export async function signAvatarUrls(paths: readonly (string | null | undefined)[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => typeof p === 'string' && p.length > 0))];
  if (unique.length === 0) return {};
  try {
    const { data: { session } } = await createClient().auth.getSession();
    const user = session?.user.id ?? null;
    if (owner !== user) { invalidateAvatarUrls(); owner = user; }
    if (!user) return {};
    const epoch = generation;
    const missing = unique.filter(p => (cache.get(p)?.expires ?? 0) <= Date.now() && !pending.has(p));
    for (let start = 0; start < missing.length; start += 50) {
      const batch = missing.slice(start, start + 50);
      let request!: Promise<void>;
      request = (async () => {
        const response = await fetch('/api/avatars/sign', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paths: batch }),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) return;
        const result = await response.json();
        if (epoch !== generation || !result?.urls || typeof result.urls !== 'object') return;
        for (const path of batch) {
          const url = result.urls[path];
          if (pending.get(path) === request && typeof url === 'string' && url.startsWith('https://')) {
            if (cache.size >= 500) cache.delete(cache.keys().next().value!);
            cache.set(path, { url, expires: Date.now() + 55 * 60000 });
          }
        }
      })().catch(() => undefined).finally(() => {
        for (const p of batch) if (pending.get(p) === request) pending.delete(p);
      });
      for (const p of batch) pending.set(p, request);
    }
    await Promise.all(unique.map(p => pending.get(p)));
    return epoch === generation ? Object.fromEntries(unique.flatMap(p => {
      const e = cache.get(p); return e && e.expires > Date.now() ? [[p, e.url]] : [];
    })) : {};
  } catch {
    return {};
  }
}
