export interface PreparedSentence { chunks: string[]; orders: number[][] }
const label = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

/** Provider output is untrusted; an order must reconstruct the stored ETS source. */
export function validateSentencePreparation(text: string, value: unknown): PreparedSentence | null {
  if (!value || typeof value !== 'object') return null;
  const { chunks, orders } = value as PreparedSentence;
  if (!Array.isArray(chunks) || chunks.length < 3 || chunks.length > 12 ||
    chunks.some(c => typeof c !== 'string' || !c.trim() || c.length > 300) ||
    !Array.isArray(orders) || !orders.length || orders.length > 16) return null;
  if (orders.some(o => !Array.isArray(o) || o.length !== chunks.length || new Set(o).size !== chunks.length ||
    o.some(n => !Number.isInteger(n) || n < 0 || n >= chunks.length))) return null;
  if (!orders.some(o => label(o.map(n => chunks[n]).join(' ')) === label(text))) return null;
  return { chunks, orders };
}
