import { uniqueQuizLabels } from '@/lib/quiz/labels';

const BLANK_PATTERN = /-{3,}|_{2,}|\.{3,}|…/;

export interface CollocationStemParts {
  before: string;
  after: string;
}

/**
 * Splits a collocation stem around its single blank placeholder (`_____`, `---`, `...`, `…`).
 * Returns `null` if the stem does not contain a valid blank placeholder.
 */
export function splitCollocationStem(stem: string): CollocationStemParts | null {
  const match = BLANK_PATTERN.exec(stem);
  if (!match || match.index === undefined) return null;
  const before = stem.slice(0, match.index);
  const after = stem.slice(match.index + match[0].length);
  // Reject stems with more than one blank
  if (BLANK_PATTERN.test(after)) return null;
  return { before, after };
}

/**
 * Reconstructs the completed collocation phrase for results/review screens.
 */
export function formatCompletedCollocation(stem: string, answerWord: string): string {
  const parts = splitCollocationStem(stem);
  if (!parts) return `${stem} (${answerWord})`.trim();
  return `${parts.before}${answerWord}${parts.after}`.replace(/\s+/g, ' ').trim();
}

export interface CollocationCandidate {
  stem: string;
  meaning?: string | null;
  options: readonly string[];
  answerIndex: number;
  /**
   * Known valid answers for the same `(stem, meaning)` across the active pool,
   * used to detect ambiguous collocations where two choices are both valid.
   */
  knownValidAnswers?: readonly string[];
}

export interface CollocationValidation {
  eligible: boolean;
  reason?:
    | 'missing_meaning'
    | 'invalid_blank'
    | 'invalid_choices'
    | 'invalid_answer_index'
    | 'ambiguous_distractor';
}

/**
 * Normalizes a label for case/whitespace/Unicode-insensitive comparison, e.g.
 * to group collocation candidates by `(stem, meaning)` across the pool before
 * checking for an ambiguous distractor.
 */
export function normalizeCollocationLabel(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Validates a collocation item before it enters a game session (Plan 9.1–9.4):
 * - Requires a non-empty Vietnamese meaning (`missing_meaning`).
 * - Requires exactly one blank slot in the stem (`invalid_blank`).
 * - Requires 4 distinct non-empty options (`invalid_choices`).
 * - Rejects items where any distractor is also a valid answer for the same `(stem, meaning)`
 *   (`ambiguous_distractor`).
 */
export function validateCollocationItem(item: CollocationCandidate): CollocationValidation {
  const meaning = typeof item.meaning === 'string' ? item.meaning.trim() : '';
  if (!meaning) {
    return { eligible: false, reason: 'missing_meaning' };
  }

  if (!splitCollocationStem(item.stem)) {
    return { eligible: false, reason: 'invalid_blank' };
  }

  const cleanedOptions = item.options.map((o) => o.trim()).filter(Boolean);
  if (cleanedOptions.length !== 4 || uniqueQuizLabels(cleanedOptions).length < 4) {
    return { eligible: false, reason: 'invalid_choices' };
  }

  if (
    !Number.isInteger(item.answerIndex) ||
    item.answerIndex < 0 ||
    item.answerIndex >= 4
  ) {
    return { eligible: false, reason: 'invalid_answer_index' };
  }

  const validSet = new Set(
    (item.knownValidAnswers ?? []).map(normalizeCollocationLabel).filter(Boolean),
  );
  if (validSet.size > 0) {
    const hasAmbiguousDistractor = cleanedOptions.some(
      (opt, idx) => idx !== item.answerIndex && validSet.has(normalizeCollocationLabel(opt)),
    );
    if (hasAmbiguousDistractor) {
      return { eligible: false, reason: 'ambiguous_distractor' };
    }
  }

  return { eligible: true };
}
