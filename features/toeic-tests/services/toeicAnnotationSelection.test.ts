// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildSelectionDraft } from './toeicAnnotationAnchoring';

describe('direct annotation selection', () => {
  it('keeps the quote and offsets aligned after whitespace and existing marks', () => {
    document.body.innerHTML = '<p data-toeic-text-target="question" data-toeic-text-target-id="q">  Hello <mark>world</mark> today</p>';
    const p = document.querySelector('p')!;
    const range = document.createRange();
    range.setStart(p.firstChild!, 0);
    range.setEnd(p.querySelector('mark')!.firstChild!, 5);
    const selection = window.getSelection()!;
    selection.removeAllRanges(); selection.addRange(range);
    expect(buildSelectionDraft(selection)).toMatchObject({ quote: 'Hello world', startOffset: 2, endOffset: 13, documentIndex: null, comment: null });
    selection.removeAllRanges();
  });

  it('keeps documentIndex null and tags option key in comment for answer option selections', () => {
    document.body.innerHTML = '<span data-toeic-answer-text data-toeic-text-target="question" data-toeic-text-target-id="q153" data-toeic-option-key="A">To report on beach conditions</span>';
    const span = document.querySelector('span')!;
    const range = document.createRange();
    range.setStart(span.firstChild!, 0);
    range.setEnd(span.firstChild!, 9);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    expect(buildSelectionDraft(selection)).toEqual({
      questionId: 'q153',
      passageId: null,
      documentIndex: null,
      startOffset: 0,
      endOffset: 9,
      quote: 'To report',
      comment: 'option:A',
    });
    selection.removeAllRanges();
  });
});
