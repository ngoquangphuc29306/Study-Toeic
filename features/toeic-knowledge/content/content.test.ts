import { describe, expect, it } from 'vitest';
import { parseKnowledgeArticle } from './parseArticle';
import { validateKnowledgeCatalog } from './validateCatalog';
import { filterKnowledgeArticles } from './searchCatalog';

const meta = `---
id: test-article
slug: test-article
title: Tính từ và trạng từ
description: Kiến thức từ loại
category: grammar
kind: concept
exam: toeic-lr
parts: [5]
skills: [word-forms]
level: foundation
order: 1
estimated_minutes: 5
status: published
revision: 1
content_origin: original
aliases: []
related_lessons: []
prerequisites: []
sources:
  - title: Reference
    url: https://example.com/grammar
    checked_at: '2026-12-12'
last_verified_at: '2026-12-12'
---
`;
const parse = (body = '## Kiến thức {#knowledge}\n\nNội dung') => parseKnowledgeArticle(meta + body, 'fixture.md');
describe('knowledge content', () => {
  it('retains anchor independently of heading title and preserves tables', () => {
    const a = parse('## Tiêu đề khác {#knowledge}\n\n| A | B |\n|---|---|\n| C | D |');
    expect(a.toc[0]).toMatchObject({ id: 'knowledge', title: 'Tiêu đề khác' });
    expect(a.blocks[0]).toMatchObject({ type: 'markdown', markdown: expect.stringContaining('| C | D |') });
  });
  it('rejects duplicate IDs and broken references', () => {
    expect(() => validateKnowledgeCatalog([parse(), parse()])).toThrow(/duplicate/i);
    expect(() => validateKnowledgeCatalog([{ ...parse(), meta: { ...parse().meta, related_lessons: ['missing'] } }])).toThrow(/missing/);
  });
  it.each(['<script>alert(1)</script>', '<details>x</details>', '[x](javascript:alert)'])('rejects unsafe source %s', body => {
    expect(() => parse(body)).toThrow();
  });
  it('rejects malformed metadata, cycles, and duplicate anchors', () => {
    expect(() => parseKnowledgeArticle(meta.replace('parts: [5]', 'parts: [8]'), 'f.md')).toThrow();
    expect(() => parse('## A {#same}\n## B {#same}')).toThrow();
    const a = parse(); a.meta.prerequisites = ['test-article'];
    expect(() => validateKnowledgeCatalog([a])).toThrow();
  });
  it('validates quiz answers and retains shared dialogue context', () => {
    const quiz = { id: 'quiz', instruction: 'Chọn đáp án', contextMarkdown: '> A: Hello\n\n| A | B |\n|---|---|', questions: [{ id: 'q1', promptMarkdown: 'Question', options: [{ id: 'A', text: 'one' }, { id: 'B', text: 'two' }], answerId: 'B', explanationMarkdown: 'Because' }] };
    const a = parse('## Luyện tập {#practice}\n\n```toeic-quiz\n' + JSON.stringify(quiz) + '\n```');
    expect(a.blocks[1]).toMatchObject({ type: 'quiz', quiz });
    quiz.questions[0].answerId = 'C';
    expect(() => parse('```toeic-quiz\n' + JSON.stringify(quiz) + '\n```')).toThrow();
  });
  it('searches without accents and combines filters', () => {
    const a = parse().meta;
    expect(filterKnowledgeArticles([a], 'tinh tu', { category: 'grammar', part: '5', status: 'all' }, {})).toHaveLength(1);
    expect(filterKnowledgeArticles([a], '', { category: 'all', part: 'speaking', status: 'all' }, {})).toHaveLength(0);
  });
});
