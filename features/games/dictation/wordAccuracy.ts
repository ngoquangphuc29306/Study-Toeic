import { normalizeDictation } from '@/features/toeic-tests/services/toeicDictation';

export interface DictationWordDiffToken {
  word: string;
  status: 'matched' | 'missing';
}

export interface DictationWordAccuracyResult {
  accuracy: number;
  edits: number;
  expectedCount: number;
  matchedCount: number;
  qualifiesForSpeedBonus: boolean;
  bestExpected: string;
  tokens: DictationWordDiffToken[];
  extraWords: string[];
}

function splitNormalizedWords(text: string): string[] {
  const norm = normalizeDictation(text);
  return norm ? norm.split(' ') : [];
}

/**
 * Word-level Levenshtein edit distance + LCS alignment for Phase 12 (Nghe chép).
 * Matches `game_content.game_accuracy('dictation', ...)` in SQL:
 * - Swapping subject and object incurs edits (loses accuracy).
 * - Reaching >= 80% accuracy (e.g. 4/5 words) qualifies for speed bonus.
 */
export function computeWordEditDistance(
  expectedWords: readonly string[],
  inputWords: readonly string[],
): number {
  const n = expectedWords.length;
  const m = inputWords.length;
  if (n === 0) return m;
  if (m === 0) return n;

  const dp = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i += 1) {
    let diagonal = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= m; j += 1) {
      const old = dp[j]!;
      const cost = expectedWords[i - 1] === inputWords[j - 1] ? 0 : 1;
      dp[j] = Math.min(old + 1, dp[j - 1]! + 1, diagonal + cost);
      diagonal = old;
    }
  }
  return dp[m]!;
}

function alignWordsForDiff(
  displayWords: readonly string[],
  expectedNorm: readonly string[],
  inputNorm: readonly string[],
): { tokens: DictationWordDiffToken[]; extraWords: string[]; matchedCount: number } {
  const n = expectedNorm.length;
  const m = inputNorm.length;
  // Standard LCS DP table so matched words stay in true sequential order
  const lcs: number[][] = Array.from({ length: n + 1 }, () =>
    Array.from({ length: m + 1 }, () => 0),
  );
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      if (expectedNorm[i] === inputNorm[j]) {
        lcs[i]![j] = 1 + lcs[i + 1]![j + 1]!;
      } else {
        lcs[i]![j] = Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
      }
    }
  }

  const matchedExpectedIdx = new Set<number>();
  const matchedInputIdx = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (expectedNorm[i] === inputNorm[j]) {
      matchedExpectedIdx.add(i);
      matchedInputIdx.add(j);
      i += 1;
      j += 1;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) {
      i += 1;
    } else {
      j += 1;
    }
  }

  const tokens: DictationWordDiffToken[] = displayWords.map((rawWord, idx) => ({
    word: rawWord,
    status: matchedExpectedIdx.has(idx) ? 'matched' : 'missing',
  }));
  const extraWords = inputNorm.filter((_, idx) => !matchedInputIdx.has(idx));

  return { tokens, extraWords, matchedCount: matchedExpectedIdx.size };
}

export function evaluateGameDictation(
  expectedVariants: readonly string[],
  input: string,
): DictationWordAccuracyResult {
  const inputWords = splitNormalizedWords(input);
  let bestResult: DictationWordAccuracyResult | null = null;

  for (const variant of expectedVariants) {
    const trimmed = variant.trim();
    if (!trimmed) continue;
    const expectedWords = splitNormalizedWords(trimmed);
    const n = expectedWords.length;
    if (n === 0) continue;

    const edits = computeWordEditDistance(expectedWords, inputWords);
    const accuracy = Math.max(0, Math.min(1, 1 - edits / n));
    const displayWords = trimmed.split(/\s+/).filter(Boolean);
    const { tokens, extraWords, matchedCount } = alignWordsForDiff(
      displayWords.length === n ? displayWords : expectedWords,
      expectedWords,
      inputWords,
    );

    const candidate: DictationWordAccuracyResult = {
      accuracy,
      edits,
      expectedCount: n,
      matchedCount,
      qualifiesForSpeedBonus: accuracy >= 0.8,
      bestExpected: trimmed,
      tokens,
      extraWords,
    };

    if (!bestResult || candidate.accuracy > bestResult.accuracy) {
      bestResult = candidate;
    }
  }

  if (bestResult) return bestResult;

  return {
    accuracy: 0,
    edits: inputWords.length,
    expectedCount: 0,
    matchedCount: 0,
    qualifiesForSpeedBonus: false,
    bestExpected: '',
    tokens: [],
    extraWords: inputWords,
  };
}
