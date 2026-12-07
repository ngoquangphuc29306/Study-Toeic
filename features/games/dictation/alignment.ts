const tokens = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z0-9]+(?:'[a-z0-9]+)*/g) ?? [];

/** Accept only an exact, unique match against the ETS transcript, never an AI-generated answer. */
export function alignTranscript(transcript: string, response: unknown): { start: number; end: number } | null {
  if (!response || typeof response !== 'object') return null;
  const { duration, words } = response as { duration?: unknown; words?: unknown };
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0 || !Array.isArray(words)) return null;
  const expected = tokens(transcript);
  if (expected.length < 3 || expected.length > 35) return null;
  const observed = words.flatMap(w => {
    if (!w || typeof w.word !== 'string' || typeof w.start !== 'number' || typeof w.end !== 'number') return [];
    return tokens(w.word).map(token => ({ token, start: w.start as number, end: w.end as number }));
  });
  const matches: { start: number; end: number }[] = [];
  for (let i = 0; i <= observed.length - expected.length; i++) {
    const span = observed.slice(i, i + expected.length);
    if (!span.every((w, j) => w.token === expected[j])) continue;
    if (!span.every((w, j) => Number.isFinite(w.start) && Number.isFinite(w.end) && w.start >= 0 &&
      w.end > w.start && w.end <= duration && (j === 0 || w.start >= span[j - 1].start))) continue;
    const start = span[0].start, end = span.at(-1)!.end;
    if (end - start < .3 || end - start > 23) continue;
    matches.push({ start: Math.max(0, start - .08), end: Math.min(duration, end + .08) });
  }
  return matches.length === 1 ? matches[0] : null;
}
