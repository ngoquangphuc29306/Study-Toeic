import { describe, expect, it } from 'vitest';
import {
  formatCompletedGrammarSentence,
  normalizeEtsGrammarQuestion,
  splitGrammarStem,
} from './etsGrammar';

describe('etsGrammar (Phase 10.1 / 10.4)', () => {
  it('accepts a valid Part 5 question and preserves source metadata', () => {
    const result = normalizeEtsGrammarQuestion({
      part: 5,
      stem: 'Because of a recent artwork donation, the Libsing Art Museum will soon be displaying a new _____ .',
      options: {
        A: 'exhibits',
        B: 'exhibition',
        C: 'exhibited',
        D: 'exhibiting',
      },
      answer: 'B',
      year: 2024,
      testLabel: 'Test 1',
      questionNumber: 101,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.answerIndex).toBe(1);
      expect(result.value.sourceLabel).toBe('ETS 2024 · Test 1 · Câu 101');
      expect(splitGrammarStem(result.value.stem)).not.toBeNull();
      expect(
        formatCompletedGrammarSentence(result.value.stem, result.value.options[1]),
      ).toContain('displaying a new exhibition');
    }
  });

  it('rejects Part 6 questions (Plan 10.4)', () => {
    const result = normalizeEtsGrammarQuestion({
      part: 6,
      stem: 'Please _____ the attached itinerary.',
      options: { A: 'review', B: 'reviewed', C: 'reviewing', D: 'reviews' },
      answer: 'A',
    });

    expect(result).toEqual({ ok: false, reason: 'outside_part_5' });
  });

  it('rejects questions with duplicate choices or missing blank', () => {
    const duplicate = normalizeEtsGrammarQuestion({
      part: 5,
      stem: 'She _____ to the office.',
      options: { A: 'goes', B: 'Goes', C: 'went', D: 'going' },
      answer: 'A',
    });
    expect(duplicate).toEqual({ ok: false, reason: 'invalid_choices' });

    const noBlank = normalizeEtsGrammarQuestion({
      part: 5,
      stem: 'She went to the office yesterday.',
      options: { A: 'a', B: 'b', C: 'c', D: 'd' },
      answer: 'A',
    });
    expect(noBlank).toEqual({ ok: false, reason: 'invalid_blank' });
  });
});
