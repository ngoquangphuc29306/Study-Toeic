import { describe, expect, it } from 'vitest';
import {
  buildRainAcceptedAnswers,
  isRainAnswerAccepted,
  normalizeRainAnswer,
} from './acceptedAnswers';

describe('acceptedAnswers (Phase 8.1 / 8.4)', () => {
  it('accepts both primary word and listed accepted variants (e.g. bill and invoice)', () => {
    const result = buildRainAcceptedAnswers({
      word: 'invoice',
      meaning: 'hóa đơn',
      partOfSpeech: 'noun',
      acceptedAnswers: ['bill', 'Invoice'],
      poolSynonymsForMeaning: ['bill'],
    });

    expect(result.eligible).toBe(true);
    expect(result.accepted).toEqual(['invoice', 'bill']);
    expect(isRainAnswerAccepted('  INVOICE! ', result.accepted)).toBe(true);
    expect(isRainAnswerAccepted('bill', result.accepted)).toBe(true);
    expect(isRainAnswerAccepted('receipt', result.accepted)).toBe(false);
  });

  it('rejects ambiguous prompts when pool synonyms for the same meaning are missing from acceptedAnswers', () => {
    const result = buildRainAcceptedAnswers({
      word: 'invoice',
      meaning: 'hóa đơn',
      acceptedAnswers: [],
      poolSynonymsForMeaning: ['bill'],
    });

    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('ambiguous_missing_variants');
    expect(result.missingSynonyms).toEqual(['bill']);
  });

  it('normalizes curly apostrophes, punctuation, and extra whitespace like SQL normal_answer', () => {
    expect(normalizeRainAnswer("  Don’t  give-up! ")).toBe("don't give up");
    expect(normalizeRainAnswer(" 'quoted' ")).toBe('quoted');
  });
});
