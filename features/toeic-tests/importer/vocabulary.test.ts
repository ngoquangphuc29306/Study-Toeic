import { parseVocabularyContent, toVocabularyContent } from './vocabulary';

describe('TOEIC vocabulary normalization', () => {
  it('parses noun, verb, adjective and multi-word phrases', () => {
    const result = parseVocabularyContent(
      'Focus group (n.phr): nhóm thảo luận\n\n\nwell-known (adj): nổi tiếng\n\nrun out (v): hết'
    );

    expect(result?.items).toEqual([
      { word: 'Focus group', partOfSpeech: 'n.phr', meaningVi: 'nhóm thảo luận' },
      { word: 'well-known', partOfSpeech: 'adj', meaningVi: 'nổi tiếng' },
      { word: 'run out', partOfSpeech: 'v', meaningVi: 'hết' },
    ]);
    expect(result?.unparsedLineCount).toBe(0);
  });

  it('parses inline ETS glossaries without a colon', () => {
    const parsed = parseVocabularyContent('handbag (n) túi xách | display case (n) tủ trưng bày');
    expect(parsed?.items.map(item => item.meaningVi)).toEqual(['túi xách', 'tủ trưng bày']);
  });

  it('preserves raw text and reports malformed blocks', () => {
    const result = parseVocabularyContent('Valid (n): hợp lệ\n\nMalformed line');

    expect(result?.items).toHaveLength(1);
    expect(result?.unparsedLineCount).toBe(1);
    expect(result?.raw).toContain('Malformed line');
  });

  it('returns structured JSON content or null for empty input', () => {
    expect(toVocabularyContent('Word (n): Nghĩa')).toEqual({
      items: [{ word: 'Word', partOfSpeech: 'n', meaningVi: 'Nghĩa' }],
      raw: 'Word (n): Nghĩa',
    });
    expect(toVocabularyContent('   ')).toBeNull();
  });
});

it('separates consecutive entries, optional tags and parenthesized headwords', () => {
  const result = parseVocabularyContent('* Cover an event: đưa tin sự kiện\nHuman Resources (HR) (n): nhân sự\n"subject (n): chủ đề"');
  expect(result?.items).toEqual([
    { word: 'Cover an event', partOfSpeech: null, meaningVi: 'đưa tin sự kiện' },
    { word: 'Human Resources (HR)', partOfSpeech: 'n', meaningVi: 'nhân sự' },
    { word: 'subject', partOfSpeech: 'n', meaningVi: 'chủ đề' },
  ]);
  expect(result?.unparsedLineCount).toBe(0);
  expect(parseVocabularyContent('M: Xin chào\nTừ: Camille Patel')?.items).toEqual([]);
});
