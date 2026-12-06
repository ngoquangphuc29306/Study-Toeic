import type { JsonObject, JsonValue, RawToeicQuestion } from './types.ts';
import { etsPassageGlossaries } from './etsPassageGlossaries.ts';

export interface ParsedVocabularyItem {
  [key: string]: JsonValue;
  word: string;
  partOfSpeech: string | null;
  meaningVi: string;
}

export interface ParsedVocabularyContent {
  items: ParsedVocabularyItem[];
  raw: string;
  unparsedLineCount: number;
}

const taggedHead = /^(.*)\s+\(((?:n|v|adj|adv|prep|phr|phra|phrase|idiom|idm|pron|pro|conj)(?:[\s.,/-]+(?:n|v|adj|adv|prep|phr|phra|ing|ed|pp|past|er))*)\)$/i;
const sourceCorrections: Record<string, string> = {
  'Hàng': 'Hang',
  'Triệu tập/Kêu gọi': 'Call a meeting',
  'by bất kỳ cơ hội nào': 'by any chance',
  'rẻsumẻ': 'résumé',
};

export function parseVocabularyContent(value: string | null | undefined): ParsedVocabularyContent | null {
  const raw = value?.trim() ?? '';
  if (!raw) return null;

  const items: ParsedVocabularyItem[] = [];
  let unparsedLineCount = 0;
  for (const sourceLine of raw.split(/[\n|]/)) {
    const line = sourceLine.trim().replace(/^(?:[*•-]\s+|")/, '').replace(/"$/, '').trim();
    if (!line) continue;
    const pair = /^(.+?)\s*:\s*(.+)$/.exec(line) ?? /^(.+\))\s+(.+)$/.exec(line);
    if (pair) {
      const head = pair[1].trim();
      const tagged = taggedHead.exec(head);
      const original = (tagged?.[1] ?? head).trim();
      const word = Object.hasOwn(sourceCorrections, original) ? sourceCorrections[original] : original;
      if (/^[a-zé0-9][a-zé0-9\s.'’/,&()+…-]*$/i.test(word) && (tagged || !/^(?:M|W|From|To|Subject|Date)$/i.test(word))) {
        items.push({ word, partOfSpeech: tagged?.[2] ?? null, meaningVi: pair[2].trim() });
        continue;
      }
    }
    unparsedLineCount++;
  }
  return { items, raw, unparsedLineCount };
}

export function questionVocabulary(question: RawToeicQuestion, previous?: RawToeicQuestion) {
  const parsed = parseVocabularyContent(question.tu_vung);
  if (!parsed || parsed.items.length || !question.passage_id) return parsed;
  const source = /^\(Xem từ vựng ở câu trước\)$/i.test(parsed.raw)
    && previous?.passage_id === question.passage_id
    && previous.question_number === question.question_number - 1
    ? previous.tu_vung : etsPassageGlossaries[question.passage_id];
  const glossary = parseVocabularyContent(source);
  if (glossary?.items.length) return { ...glossary, raw: parsed.raw };
  return parsed;
}

export function toVocabularyContent(value: string | null | undefined): JsonObject | null {
  const parsed = parseVocabularyContent(value);
  return parsed ? { items: parsed.items, raw: parsed.raw } : null;
}
