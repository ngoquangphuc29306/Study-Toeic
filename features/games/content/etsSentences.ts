/**
 * Sentence chunking, unique-ID tile handling, and multi-order matching helpers
 * for Phase 11 (Xây câu / Sentence Builder).
 */

export interface SentenceChunkTile {
  id: number;
  text: string;
}

export function normalizeChunkLabel(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Assigns stable unique numeric IDs (`0..n-1`) to every chunk so sentences
 * containing duplicate words (e.g. two `"the"` tiles) never collide or lose tiles.
 */
export function buildSentenceTiles(chunks: readonly string[]): SentenceChunkTile[] {
  return chunks.map((text, id) => ({ id, text }));
}

/**
 * Formats an ordered list of chunk indices into the readable English sentence.
 */
export function formatSentenceFromOrder(
  chunks: readonly string[],
  order: readonly number[],
): string {
  return order
    .map((idx) => chunks[idx] ?? '')
    .filter(Boolean)
    .join(' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

/**
 * Checks whether a submitted index order matches ANY approved valid order,
 * allowing identical-text tiles to swap places freely (Plan 11.4).
 */
export function isSentenceOrderAccepted(
  chunks: readonly string[],
  submittedOrder: readonly number[],
  validOrders: readonly (readonly number[])[],
): boolean {
  if (submittedOrder.length !== chunks.length) return false;
  const seen = new Set(submittedOrder);
  if (seen.size !== chunks.length) return false;

  const submittedLabels = submittedOrder.map((idx) => normalizeChunkLabel(chunks[idx] ?? ''));
  return validOrders.some((validOrder) => {
    if (validOrder.length !== chunks.length) return false;
    return validOrder.every(
      (expectedIdx, pos) =>
        normalizeChunkLabel(chunks[expectedIdx] ?? '') === submittedLabels[pos],
    );
  });
}

/**
 * Picks the closest valid order from `answerKey` to give accurate per-tile
 * green/red position feedback during the reveal phase (Ảnh 3 & 4).
 */
export function findBestMatchingOrder(
  chunks: readonly string[],
  submittedOrder: readonly number[],
  validOrders: readonly (readonly number[])[],
): readonly number[] | null {
  if (validOrders.length === 0) return null;
  let best = validOrders[0]!;
  let bestMatches = -1;

  for (const candidate of validOrders) {
    let matches = 0;
    for (let pos = 0; pos < candidate.length && pos < submittedOrder.length; pos += 1) {
      const a = normalizeChunkLabel(chunks[submittedOrder[pos]!] ?? '');
      const b = normalizeChunkLabel(chunks[candidate[pos]!] ?? '');
      if (a && a === b) matches += 1;
    }
    if (matches > bestMatches) {
      bestMatches = matches;
      best = candidate;
    }
  }
  return best;
}
