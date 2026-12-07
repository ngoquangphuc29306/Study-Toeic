/**
 * Signs a batch of private `avatars` Storage paths into displayable URLs.
 * Other players' avatar paths can't be signed from the browser directly —
 * the bucket's RLS only lets a user read their own avatar — so this goes
 * through /api/avatars/sign, which signs them server-side with the
 * service-role key after validating each path's shape.
 */
export async function signAvatarUrls(
  paths: readonly (string | null | undefined)[],
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => typeof p === 'string' && p.length > 0))];
  if (unique.length === 0) return {};
  try {
    const response = await fetch('/api/avatars/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths: unique }),
    });
    if (!response.ok) return {};
    const result = await response.json();
    return result && typeof result === 'object' && result.urls && typeof result.urls === 'object'
      ? (result.urls as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}
