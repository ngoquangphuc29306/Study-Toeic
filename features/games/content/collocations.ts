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

