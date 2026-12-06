import type { ToeicOptionKey } from '../types';
import type { ToeicTextAnnotation } from '../toolContracts';

export type ToeicAnnotatorSurfaceId = 'left' | 'right';
export type ToeicLeftBlockKind = 'passage' | 'media';

export interface ToeicAnnotationPlacement {
  surface: ToeicAnnotatorSurfaceId;
  anchorId: string | null;
}

export function makeSurfaceComment(surface: ToeicAnnotatorSurfaceId): string {
  return `surface:${surface}`;
}

export function makeOptionAnchorId(questionId: string, option: ToeicOptionKey): string {
  return `anchor:q:${questionId}:option:${option}`;
}

export function makeStemAnchorId(questionId: string): string {
  return `anchor:q:${questionId}:stem`;
}

export function makeLeftBlockAnchorId(kind: ToeicLeftBlockKind): string {
  return `anchor:left:${kind}`;
}

export function parseAnnotationPlacement(comment: string | null | undefined): ToeicAnnotationPlacement {
  if (!comment) return { surface: 'right', anchorId: null };
  if (comment === 'surface:left') return { surface: 'left', anchorId: null };
  if (comment === 'surface:right') return { surface: 'right', anchorId: null };
  if (comment.startsWith('anchor:left:')) return { surface: 'left', anchorId: comment };
  if (comment.startsWith('anchor:')) return { surface: 'right', anchorId: comment };
  return { surface: 'right', anchorId: null };
}

export function belongsToSurface(
  annotation: Pick<ToeicTextAnnotation, 'comment'>,
  surface: ToeicAnnotatorSurfaceId,
): boolean {
  return parseAnnotationPlacement(annotation.comment).surface === surface;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, Number(value.toFixed(4))));
}

/**
 * Computes normalized box geometry relative to a target DOMRect, ensuring
 * x >= 0, y >= 0, width > 0, height > 0, x + width <= 1, y + height <= 1
 * so Supabase `create_toeic_annotator_annotation` box checks always pass.
 */
export function computeNormalizedBoxInRect(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  preferredWidth: number,
  preferredHeight: number,
): { kind: 'box'; x: number; y: number; width: number; height: number } {
  const safeW = Math.max(1, rect.width);
  const safeH = Math.max(1, rect.height);
  const width = Math.max(0.02, Math.min(0.96, Number(preferredWidth.toFixed(4))));
  const height = Math.max(0.02, Math.min(0.96, Number(preferredHeight.toFixed(4))));
  const rawX = (clientX - rect.left) / safeW;
  const rawY = (clientY - rect.top) / safeH;
  const x = clamp01(Math.max(0.01, Math.min(1 - width - 0.005, rawX)));
  const y = clamp01(Math.max(0.01, Math.min(1 - height - 0.005, rawY)));
  return { kind: 'box', x, y, width, height };
}

/**
 * Finds the deepest `[data-toeic-anchor-id]` element inside `container`
 * whose bounding rect contains `(clientX, clientY)`. Works reliably in both
 * real browsers (regardless of pointer-events overlay) and jsdom.
 */
export function findAnchorElementAtPoint(
  container: HTMLElement | null,
  clientX: number,
  clientY: number,
): HTMLElement | null {
  if (!container) return null;
  const candidates = Array.from(container.querySelectorAll<HTMLElement>('[data-toeic-anchor-id]'));
  let best: HTMLElement | null = null;
  let bestArea = Number.POSITIVE_INFINITY;
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
      const area = rect.width * rect.height;
      if (area <= bestArea) {
        best = el;
        bestArea = area;
      }
    }
  }
  return best;
}
