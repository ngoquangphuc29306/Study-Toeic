import { useCallback, useEffect, useRef, useState } from 'react';
import { invalidateAvatarUrls, signAvatarUrls } from '../server/avatarUrls';

/**
 * Batch-signs a list of avatar Storage paths and tracks which ones failed to
 * load, so callers can render <img> when a signed URL is available and the
 * colored-initials fallback otherwise.
 */
export function useAvatarUrls(paths: readonly (string | null | undefined)[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const retried = useRef(new Set<string>());
  const [refresh, setRefresh] = useState(0);

  // Join into a stable string key so the effect only re-runs when the actual
  // set of paths changes, not on every render that passes a fresh array.
  const key = paths
    .filter((p): p is string => typeof p === 'string' && p.length > 0)
    .sort()
    .join(',');

  useEffect(() => {
    if (!key) return;
    let active = true;
    void signAvatarUrls(key.split(',')).then((next) => {
      if (active && Object.keys(next).length > 0) {
        setUrls((prev) => ({ ...prev, ...next }));
        setFailed(prev => new Set([...prev].filter(path => !next[path])));
        for (const path of Object.keys(next)) retried.current.delete(path);
      }
    });
    const renewal = window.setTimeout(() => setRefresh(n => n + 1), 55 * 60000 + 100);
    return () => {
      active = false;
      window.clearTimeout(renewal);
    };
  }, [key, refresh]);

  const resolve = useCallback(
    (path: string | null | undefined): string | undefined => {
      if (!path || failed.has(path)) return undefined;
      return urls[path];
    },
    [urls, failed],
  );

  const markFailed = useCallback((path: string | null | undefined) => {
    if (!path) return;
    setFailed((prev) => (prev.has(path) ? prev : new Set(prev).add(path)));
    if (retried.current.has(path)) return;
    retried.current.add(path);
    invalidateAvatarUrls(path);
    void signAvatarUrls([path]).then(next => {
      if (next[path]) {
        setUrls(prev => ({ ...prev, ...next }));
        setFailed(prev => new Set([...prev].filter(p => p !== path)));
      }
    });
  }, []);

  return { resolve, markFailed };
}
