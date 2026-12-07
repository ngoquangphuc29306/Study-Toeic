function label(value: unknown): string {
  return typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase() : '';
}

type VocabularyItem = { word?: unknown; meaningVi?: unknown; partOfSpeech?: unknown };

export function vocabularyPool(items: readonly (VocabularyItem | null)[]) {
  const distinct = new Map<string, [string, string]>();
  const senses = new Map<string, Set<string>>();
  const translations = new Map<string, Set<string>>();
  function associate(index: Map<string, Set<string>>, prompt: string, answer: string) {
    if (!index.has(prompt)) index.set(prompt, new Set());
    index.get(prompt)!.add(answer);
  }
  let incomplete = 0;
  let phrases = 0;
  for (const item of items) {
    const word = label(item?.word);
    const meaning = label(item?.meaningVi);
    if (!word || !meaning) {
      incomplete++;
      continue;
    }
    const key = JSON.stringify([word, label(item?.partOfSpeech), meaning]);
    if (distinct.has(key)) continue;
    distinct.set(key, [word, meaning]);
    associate(senses, word, meaning);
    associate(translations, meaning, word);
    if (/^[a-zé]+(?:['’-][a-zé]+)*(?: [a-zé]+(?:['’-][a-zé]+)*)+$/i.test(word)) phrases++;
  }
  let fourChoiceCandidates = 0;
  let reverseChoiceCandidates = 0;
  for (const [word, meaning] of distinct.values()) {
    if (translations.size - senses.get(word)!.size >= 3) fourChoiceCandidates++;
    if (senses.size - translations.get(meaning)!.size >= 3) reverseChoiceCandidates++;
  }
  return { occurrences: items.length, incomplete, distinct: distinct.size, words: senses.size,
    meanings: translations.size, phrases, fourChoiceCandidates, reverseChoiceCandidates };
}

const blank = /-{3,}|_{2,}|\.{3,}|…/g;

export function grammarIssue(part: number, stem: unknown, options: Record<string, unknown> | null, answer: unknown) {
  if (part !== 5) return 'outside_part_5';
  if (typeof stem !== 'string' || stem.match(blank)?.length !== 1 || !/[a-z]/i.test(stem)) return 'invalid_blank';
  const keys = ['A', 'B', 'C', 'D'];
  const labels = keys.map(key => label(options?.[key]));
  if (labels.includes('') || new Set(labels).size !== 4) return 'invalid_choices';
  return typeof answer === 'string' && keys.includes(answer) ? null : 'invalid_key';
}

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

export function sentenceCandidates(text: string | null): string[] {
  if (!text) return [];
  return [...segmenter.segment(text)].map(({ segment }) => segment.trim()).filter(s =>
    /^[A-Z]/.test(s) && /[.!?]["”']?$/.test(s) && (s.match(/[A-Za-z]+/g)?.length ?? 0) >= 3 &&
    !s.match(blank) && !/[<>{}\n]/.test(s),
  ).map(label);
}

export function verifiedClip(clip: {
  transcript: string; audio: boolean; reviewed: boolean; standalone: boolean; start?: number; end?: number;
}): boolean {
  if (!clip.reviewed || !clip.audio || !clip.transcript.trim()) return false;
  const sentences = [...segmenter.segment(clip.transcript.trim())];
  if (sentences.length !== 1 || !/[a-z]/i.test(clip.transcript)) return false;
  if (clip.standalone) return true;
  return typeof clip.start === 'number' && Number.isFinite(clip.start) && clip.start >= 0 &&
    typeof clip.end === 'number' && Number.isFinite(clip.end) && clip.end > clip.start;
}
