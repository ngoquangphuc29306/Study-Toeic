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
    expect(buildSelectionDraft(selection)).toMatchObject({ quote: 'Hello world', startOffset: 2, endOffset: 13 });
    selection.removeAllRanges();
  });
});
