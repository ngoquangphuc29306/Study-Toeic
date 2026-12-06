// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { ToeicTextAnnotation } from '../toolContracts';
import {
  belongsToSurface,
  computeNormalizedBoxInRect,
  findAnchorElementAtPoint,
  makeLeftBlockAnchorId,
  makeOptionAnchorId,
  makeStemAnchorId,
  makeSurfaceComment,
  parseAnnotationPlacement,
} from './toeicAnnotatorAnchor';

function makeVisualAnnotation(comment: string | null): ToeicTextAnnotation {
  return {
    id: 'a1',
    testId: 't1',
    questionId: 'q1',
    passageId: null,
    documentIndex: null,
    startOffset: 0,
    endOffset: 1,
    quote: '[annotation]',
    style: 'highlight',
    annotationType: 'text',
    color: '#EF4444',
    strokeWidth: 2,
    geometry: { kind: 'box', x: 0.1, y: 0.1, width: 0.2, height: 0.08 },
    textContent: 'Note',
    comment,
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
  };
}

describe('toeicAnnotatorAnchor', () => {
  it('builds canonical surface and block anchor identifiers', () => {
    expect(makeSurfaceComment('left')).toBe('surface:left');
    expect(makeSurfaceComment('right')).toBe('surface:right');
    expect(makeOptionAnchorId('q101', 'A')).toBe('anchor:q:q101:option:A');
    expect(makeStemAnchorId('q101')).toBe('anchor:q:q101:stem');
    expect(makeLeftBlockAnchorId('passage')).toBe('anchor:left:passage');
    expect(makeLeftBlockAnchorId('media')).toBe('anchor:left:media');
  });

  it('parses surface tags, block anchors, and falls back legacy null comments to right surface', () => {
    expect(parseAnnotationPlacement('surface:left')).toEqual({ surface: 'left', anchorId: null });
    expect(parseAnnotationPlacement('surface:right')).toEqual({ surface: 'right', anchorId: null });
    expect(parseAnnotationPlacement('anchor:left:media')).toEqual({
      surface: 'left',
      anchorId: 'anchor:left:media',
    });
    expect(parseAnnotationPlacement('anchor:q:q101:option:B')).toEqual({
      surface: 'right',
      anchorId: 'anchor:q:q101:option:B',
    });
    expect(parseAnnotationPlacement(null)).toEqual({ surface: 'right', anchorId: null });
    expect(parseAnnotationPlacement('legacy free comment')).toEqual({ surface: 'right', anchorId: null });
  });

  it('correctly assigns annotations to left or right surface', () => {
    expect(belongsToSurface(makeVisualAnnotation('surface:left'), 'left')).toBe(true);
    expect(belongsToSurface(makeVisualAnnotation('surface:left'), 'right')).toBe(false);
    expect(belongsToSurface(makeVisualAnnotation('anchor:left:passage'), 'left')).toBe(true);
    expect(belongsToSurface(makeVisualAnnotation('anchor:left:passage'), 'right')).toBe(false);
    expect(belongsToSurface(makeVisualAnnotation('anchor:q:q101:option:A'), 'right')).toBe(true);
    expect(belongsToSurface(makeVisualAnnotation('anchor:q:q101:option:A'), 'left')).toBe(false);
    expect(belongsToSurface(makeVisualAnnotation(null), 'right')).toBe(true);
    expect(belongsToSurface(makeVisualAnnotation(null), 'left')).toBe(false);
  });

  it('clamps normalized box geometry strictly within [0, 1] so x+width<=1 and y+height<=1', () => {
    const rect = { left: 100, top: 200, width: 400, height: 100 } as DOMRect;
    const inside = computeNormalizedBoxInRect(200, 250, rect, 0.25, 0.2);
    expect(inside.x).toBeCloseTo(0.25, 3);
    expect(inside.y).toBeCloseTo(0.5, 3);
    expect(inside.x + inside.width).toBeLessThanOrEqual(1);
    expect(inside.y + inside.height).toBeLessThanOrEqual(1);

    const overflow = computeNormalizedBoxInRect(999, 999, rect, 0.3, 0.25);
    expect(overflow.x + overflow.width).toBeLessThanOrEqual(1);
    expect(overflow.y + overflow.height).toBeLessThanOrEqual(1);
    expect(overflow.x).toBeGreaterThanOrEqual(0);
    expect(overflow.y).toBeGreaterThanOrEqual(0);
  });

  it('finds the closest [data-toeic-anchor-id] inside the current surface at a pointer position', () => {
    document.body.innerHTML = `
      <div id="surface">
        <div id="optA" data-toeic-anchor-id="anchor:q:q1:option:A"><span>Text A</span></div>
      </div>
      <div id="outside" data-toeic-anchor-id="anchor:q:q2:option:B"></div>
    `;
    const surface = document.getElementById('surface')!;
    const optA = document.getElementById('optA')!;
    optA.getBoundingClientRect = () => ({ left: 10, top: 20, right: 210, bottom: 70, width: 200, height: 50, x: 10, y: 20, toJSON: () => ({}) });
    const found = findAnchorElementAtPoint(surface, 50, 40);
    expect(found).toBe(optA);
    expect(findAnchorElementAtPoint(surface, 500, 500)).toBeNull();
  });
});
