import { useCallback, useEffect, useState } from 'react';
import { signAvatarUrls } from '../server/avatarUrls';

/**
 * Batch-signs a list of avatar Storage paths and tracks which ones failed to
 * load, so callers can render <img> when a signed URL is available and the
 * colored-initials fallback otherwise.
 */
export function useAvatarUrls(paths: readonly (string | null | undefined)[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());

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
      }
    });
    return () => {
      active = false;
    };
  }, [key]);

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
  }, []);

  return { resolve, markFailed };
}
