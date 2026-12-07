import { describe, expect, it } from 'vitest';
import { alignTranscript } from './alignment';

describe('ETS audio alignment', () => {
  const words = ['Number', 'seven.', 'Where', 'is', 'the', 'conference', 'being', 'held?', 'A.', 'A', 'vacation.']
    .map((word, i) => ({ word, start: i, end: i + 0.5 }));
  it('extracts the source sentence without the spoken question number or answer choices', () => {
    expect(alignTranscript('Where is the conference being held?', { duration: 12, words }))
      .toEqual({ start: 1.92, end: 7.58 });
  });
  it('rejects missing, ambiguous, reversed and out of bounds timestamps', () => {
    expect(alignTranscript('Where is the manager?', { duration: 12, words })).toBeNull();
    expect(alignTranscript('Where is the conference being held?', { duration: 6, words })).toBeNull();
    expect(alignTranscript('Where is the conference being held?', { duration: 12,
      words: words.map((w, i) => i === 5 ? { ...w, start: 1 } : w) })).toBeNull();
    expect(alignTranscript('Where is the conference being held?', { duration: 30,
      words: [...words, ...words.map(w => ({ ...w, start: w.start + 12, end: w.end + 12 }))] })).toBeNull();
  });
  it('normalizes punctuation and apostrophes but preserves word order', () => {
    expect(alignTranscript('Don’t leave yet.', { duration: 3,
      words: [{ word: "Don't", start: 1, end: 1.4 }, { word: 'leave', start: 1.5, end: 1.7 },
        { word: 'yet!', start: 1.8, end: 2 }] }))
      .toEqual({ start: .92, end: 2.08 });
  });
});
