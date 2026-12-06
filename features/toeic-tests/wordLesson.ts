export interface ToeicWordLesson {
  meaning: string; pos: string; us: string; uk: string; tip: string;
  phrases: string[][]; synonyms: string[][]; antonyms: string[][]; family: string[][]; example: string[][];
}

export function isWordLesson(value: unknown): value is ToeicWordLesson {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return ['meaning','pos','us','uk','tip'].every(key => typeof row[key] === 'string') &&
    Boolean(row.meaning) && ['phrases','synonyms','antonyms','family','example'].every(key =>
      Array.isArray(row[key]) && row[key].every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(v => typeof v === 'string' && v.trim())));
}
