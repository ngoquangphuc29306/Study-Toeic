import { grammarIssue } from './eligibility';

const GRAMMAR_BLANK_PATTERN = /-{3,}|_{2,}|\.{3,}|…/;

export interface GrammarStemParts {
  before: string;
  after: string;
}

export interface EtsGrammarQuestion {
  part: number;
  stem: string;
  options: Record<'A' | 'B' | 'C' | 'D', string>;
  answer: 'A' | 'B' | 'C' | 'D';
  year?: number | null;
  testLabel?: string | null;
  questionNumber?: number | null;
}

export interface EtsGrammarNormalized {
  stem: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  sourceLabel: string | null;
}

/**
 * Splits a TOEIC Part 5 sentence around its single blank placeholder.
 */
export function splitGrammarStem(stem: string): GrammarStemParts | null {
  const match = GRAMMAR_BLANK_PATTERN.exec(stem);
  if (!match || match.index === undefined) return null;
  const before = stem.slice(0, match.index);
  const after = stem.slice(match.index + match[0].length);
  if (GRAMMAR_BLANK_PATTERN.test(after)) return null;
  return { before, after };
}

/**
 * Reconstructs the completed Part 5 sentence for review screens.
 */
export function formatCompletedGrammarSentence(stem: string, answerWord: string): string {
  const parts = splitGrammarStem(stem);
  if (!parts) return `${stem} (${answerWord})`.trim();
  return `${parts.before}${answerWord}${parts.after}`.replace(/\s+/g, ' ').trim();
}

/**
 * Validates and normalizes an ETS TOEIC Part 5 question (Plan 10.1 & 10.4):
 * - Rejects Part 6 or any non-Part-5 question (`outside_part_5`).
 * - Requires exactly one blank, four distinct choices, and a valid A–D answer key.
 * - Preserves year/test/question metadata for the results review screen.
 */
export function normalizeEtsGrammarQuestion(
  question: EtsGrammarQuestion,
): { ok: true; value: EtsGrammarNormalized } | { ok: false; reason: string } {
  const issue = grammarIssue(question.part, question.stem, question.options, question.answer);
  if (issue) {
    return { ok: false, reason: issue };
  }

  const keys = ['A', 'B', 'C', 'D'] as const;
  const answerIndex = keys.indexOf(question.answer) as 0 | 1 | 2 | 3;
  const options: [string, string, string, string] = [
    question.options.A.trim(),
    question.options.B.trim(),
    question.options.C.trim(),
    question.options.D.trim(),
  ];

  const metaParts: string[] = [];
  if (typeof question.year === 'number' && Number.isFinite(question.year)) {
    metaParts.push(`ETS ${question.year}`);
  }
  if (typeof question.testLabel === 'string' && question.testLabel.trim()) {
    metaParts.push(question.testLabel.trim());
  }
  if (typeof question.questionNumber === 'number' && Number.isFinite(question.questionNumber)) {
    metaParts.push(`Câu ${question.questionNumber}`);
  }

  return {
    ok: true,
    value: {
      stem: question.stem.trim(),
      options,
      answerIndex,
      sourceLabel: metaParts.length > 0 ? metaParts.join(' · ') : null,
    },
  };
}
