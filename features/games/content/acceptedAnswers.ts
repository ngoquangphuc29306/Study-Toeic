/**
 * Answer normalization and accepted-variant helpers for Phase 8 (Mưa từ / Rain).
 * Mirrors `game_content.normal_answer` in `20261207020000_game_scoring.sql` so
 * client-side checks and content curation agree with server-side grading.
 */

export function normalizeRainAnswer(raw: string): string {
  const nfc = raw
    .normalize('NFC')
    .replace(/[’‘]/g, "'")
    .toLowerCase();
  // Strip apostrophes that are not between alphanumeric characters
  const cleanedQuotes = nfc.replace(/(?<![\p{L}\p{N}])'|'(?![\p{L}\p{N}])/gu, ' ');
  return cleanedQuotes
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    .trim();
}

export interface RainCandidateInput {
  word: string;
  meaning: string;
  partOfSpeech?: string | null;
  acceptedAnswers?: readonly string[];
  /**
   * Other English words in the active vocabulary pool that share the same
   * normalized Vietnamese meaning. Used to detect ambiguous prompts whose
   * variants are missing from `acceptedAnswers`.
   */
  poolSynonymsForMeaning?: readonly string[];
}

export interface RainAcceptedSet {
  eligible: boolean;
  reason?: 'empty_word' | 'empty_meaning' | 'ambiguous_missing_variants';
  primaryWord: string;
  accepted: string[];
  normalizedAccepted: string[];
  missingSynonyms: string[];
}

/**
 * Builds the deduplicated list of accepted English answers for a Rain round.
 * Rejects prompts that are ambiguous because other words in the pool share the
 * same meaning without being listed in `acceptedAnswers` (Plan 8.1).
 */
export function buildRainAcceptedAnswers(input: RainCandidateInput): RainAcceptedSet {
  const primaryWord = input.word.trim();
  const meaning = input.meaning.trim();
  const normPrimary = normalizeRainAnswer(primaryWord);

  if (!normPrimary) {
    return {
      eligible: false,
      reason: 'empty_word',
      primaryWord,
      accepted: [],
      normalizedAccepted: [],
      missingSynonyms: [],
    };
  }
  if (!meaning) {
    return {
      eligible: false,
      reason: 'empty_meaning',
      primaryWord,
      accepted: [],
      normalizedAccepted: [],
      missingSynonyms: [],
    };
  }

  const accepted: string[] = [];
  const normalizedSet = new Set<string>();

  const pushVariant = (candidate: string) => {
    const trimmed = candidate.trim();
    const norm = normalizeRainAnswer(trimmed);
    if (!norm || normalizedSet.has(norm)) return;
    normalizedSet.add(norm);
    accepted.push(trimmed);
  };

  pushVariant(primaryWord);
  for (const alt of input.acceptedAnswers ?? []) {
    pushVariant(alt);
  }

  const missingSynonyms: string[] = [];
  for (const synonym of input.poolSynonymsForMeaning ?? []) {
    const normSyn = normalizeRainAnswer(synonym);
    if (normSyn && !normalizedSet.has(normSyn)) {
      missingSynonyms.push(synonym.trim());
    }
  }

  if (missingSynonyms.length > 0) {
    return {
      eligible: false,
      reason: 'ambiguous_missing_variants',
      primaryWord,
      accepted,
      normalizedAccepted: Array.from(normalizedSet),
      missingSynonyms,
    };
  }

  return {
    eligible: true,
    primaryWord,
    accepted,
    normalizedAccepted: Array.from(normalizedSet),
    missingSynonyms: [],
  };
}

/**
 * Checks whether a learner's typed input matches any accepted answer for a Rain round.
 */
export function isRainAnswerAccepted(typed: string, acceptedAnswers: readonly string[]): boolean {
  const norm = normalizeRainAnswer(typed);
  if (!norm) return false;
  return acceptedAnswers.some((candidate) => normalizeRainAnswer(candidate) === norm);
}
