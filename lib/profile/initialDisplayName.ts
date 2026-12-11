/** Initialize a new profile from email signup or OAuth metadata. */
export function getInitialDisplayName(metadata: Record<string, unknown> | undefined): string | null {
  for (const key of ['display_name', 'full_name', 'name']) {
    const value = metadata?.[key];
    if (typeof value === 'string' && value.trim()) {
      // PostgreSQL char_length counts Unicode characters, not UTF-16 units.
      return Array.from(value.trim()).slice(0, 80).join('');
    }
  }
  return null;
}
