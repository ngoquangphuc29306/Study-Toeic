'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { ToeicTextAnnotation, ToeicAnnotationGeometry, ToeicAnnotationTool } from '../toolContracts';
import { createToeicAnnotatorAnnotation, deleteToeicAnnotation } from '../services/toeicToolService';
import {
  belongsToSurface,
  computeNormalizedBoxInRect,
  findAnchorElementAtPoint,
  makeSurfaceComment,
  parseAnnotationPlacement,
  type ToeicAnnotatorSurfaceId,
} from '../services/toeicAnnotatorAnchor';

type Point = { x: number; y: number };
type DraftText = {
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'text' | 'sticky';
  expanded: boolean;
  anchorId: string | null;
  editingId?: string;
};

function questionIdFromAnchor(anchorId: string | null, fallbackQuestionId: string): string {
  if (!anchorId?.startsWith('anchor:q:')) return fallbackQuestionId;
  const parts = anchorId.split(':');
  return parts[2] || fallbackQuestionId;
}

const ERASER_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='%23FFF1F2' stroke='%23EC4899' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21'/%3E%3Cpath d='M22 21H7'/%3E%3Cpath d='m5 11 9 9'/%3E%3C/svg%3E") 6 18, crosshair`;

function pointFromEvent(event: React.PointerEvent<HTMLElement>, element: HTMLDivElement): Point {
  const rect = element.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height))),
  };
}

/** Converts normalized points into a smooth quadratic Bézier SVG path (0..1 space). */
function pointsToSmoothPath(points: ReadonlyArray<Point>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x} ${points[i].y} ${midX} ${midY}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function distToSegmentSq(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return (p.x - projX) ** 2 + (p.y - projY) ** 2;
}

function hitTest(geometry: ToeicAnnotationGeometry, point: Point): boolean {
  const threshold = 0.024;
  if (geometry.kind === 'box') {
    const pad = 0.015;
    return (
      point.x >= geometry.x - pad &&
      point.x <= geometry.x + geometry.width + pad &&
      point.y >= geometry.y - pad &&
      point.y <= geometry.y + geometry.height + pad
    );
  }
  if (geometry.kind === 'arrow') {
    return distToSegmentSq(point, { x: geometry.x1, y: geometry.y1 }, { x: geometry.x2, y: geometry.y2 }) <= threshold * threshold;
  }
  const pts = geometry.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) return (point.x - pts[0].x) ** 2 + (point.y - pts[0].y) ** 2 <= threshold * threshold;
  for (let i = 0; i < pts.length - 1; i += 1) {
    if (distToSegmentSq(point, pts[i], pts[i + 1]) <= threshold * threshold) return true;
  }
  return false;
}

export function ToeicAnnotatorOverlay({
  surfaceId = 'right',
  testId,
  questionId,
  questionIds,
  annotations,
  visible,
  tool,
  color,
  strokeWidth,
  onCreated,
  onDeleted,
  onError,
}: {
  surfaceId?: ToeicAnnotatorSurfaceId;
  testId: string;
  questionId: string;
  questionIds?: ReadonlyArray<string>;
  annotations: ReadonlyArray<ToeicTextAnnotation>;
  visible: boolean;
  tool: ToeicAnnotationTool;
  color: string;
  strokeWidth: number;
  onCreated: (annotation: ToeicTextAnnotation) => void;
  onDeleted: (id: string) => void;
  onError: (message: string) => void;
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
  const livePathRef = useRef<SVGPathElement>(null);
  const liveRectRef = useRef<SVGRectElement>(null);
  const liveLineRef = useRef<SVGLineElement>(null);

  useEffect(() => {
    setPortalHost(surfaceRef.current?.parentElement ?? null);
  }, [questionId, questionIds, annotations]);

  // Zero-re-render refs for 60/120fps drawing & hold-drag erasing
  const drawingActiveRef = useRef(false);
  const pointsRef = useRef<Point[]>([]);
  const erasingRef = useRef(false);
  const erasedIdsRef = useRef<Set<string>>(new Set());

  // Dragging saved text/sticky items smoothly via direct DOM transform
  const itemDragRef = useRef<{
    id: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
    el: HTMLElement;
    annotation: ToeicTextAnnotation;
  } | null>(null);

  const [draftText, setDraftText] = useState<DraftText | null>(null);
  const [text, setText] = useState('');

  const drawing = tool === 'pen' || tool === 'rectangle' || tool === 'arrow';
  const allowedQuestionIds = useMemo(
    () => new Set(questionIds && questionIds.length > 0 ? questionIds : [questionId]),
    [questionId, questionIds],
  );
  const shapeAnnotations = useMemo(
    () =>
      visible
        ? annotations.filter(
            (annotation) =>
              Boolean(annotation.geometry) &&
              annotation.questionId !== null &&
              allowedQuestionIds.has(annotation.questionId) &&
              belongsToSurface(annotation, surfaceId),
          )
        : [],
    [allowedQuestionIds, annotations, surfaceId, visible],
  );

  useEffect(() => {
    erasedIdsRef.current.clear();
  }, [annotations]);

  const clearLivePreview = () => {
    livePathRef.current?.setAttribute('d', '');
    if (liveRectRef.current) {
      liveRectRef.current.setAttribute('width', '0');
      liveRectRef.current.setAttribute('height', '0');
    }
    if (liveLineRef.current) {
      liveLineRef.current.setAttribute('x1', '0');
      liveLineRef.current.setAttribute('y1', '0');
      liveLineRef.current.setAttribute('x2', '0');
      liveLineRef.current.setAttribute('y2', '0');
      liveLineRef.current.style.opacity = '0';
    }
  };

  const create = useCallback(
    async (
      geometry: ToeicAnnotationGeometry,
      annotationType: 'pen' | 'rectangle' | 'arrow' | 'text' | 'sticky',
      textContent: string | null = null,
      overrideColor?: string,
      overrideStrokeWidth?: number,
      overrideComment?: string | null,
      overrideQuestionId?: string,
    ) => {
      try {
        const saved = await createToeicAnnotatorAnnotation({
          testId,
          questionId: overrideQuestionId ?? questionId,
          passageId: null,
          documentIndex: null,
          startOffset: 0,
          endOffset: 1,
          quote: '[annotation]',
          annotationType,
          color: overrideColor ?? color,
          strokeWidth: overrideStrokeWidth ?? strokeWidth,
          geometry,
          textContent,
          comment: overrideComment ?? makeSurfaceComment(surfaceId),
        });
        onCreated(saved);
        return saved;
      } catch (cause) {
        onError(cause instanceof Error ? cause.message : 'Không thể lưu annotator.');
        return null;
      }
    },
    [color, onCreated, onError, questionId, strokeWidth, surfaceId, testId],
  );

  const replaceBoxAnnotation = useCallback(
    async (
      existing: ToeicTextAnnotation,
      nextGeom: { kind: 'box'; x: number; y: number; width: number; height: number },
      nextText: string,
      nextComment?: string | null,
      nextQuestionId?: string,
    ) => {
      const created = await create(
        nextGeom,
        existing.annotationType === 'sticky' ? 'sticky' : 'text',
        nextText,
        existing.color,
        existing.strokeWidth,
        nextComment ?? existing.comment ?? makeSurfaceComment(surfaceId),
        nextQuestionId ?? existing.questionId ?? questionId,
      );
      if (!created) return;
      try {
        await deleteToeicAnnotation(existing.id);
        onDeleted(existing.id);
      } catch {
        // New annotation is saved; ignore stale cleanup error
      }
    },
    [create, onDeleted, questionId, surfaceId],
  );

  const eraseAt = useCallback(
    (clientX: number, clientY: number, point: Point) => {
      const hitShape = [...shapeAnnotations]
        .reverse()
        .find((annotation) => !erasedIdsRef.current.has(annotation.id) && annotation.geometry && hitTest(annotation.geometry, point));

      let target = hitShape;
      if (!target && typeof document.elementsFromPoint === 'function') {
        const mark = document
          .elementsFromPoint(clientX, clientY)
          .map((element) => element.closest<HTMLElement>('[data-toeic-annotation-id]'))
          .find(Boolean);
        if (mark?.dataset.toeicAnnotationId && !erasedIdsRef.current.has(mark.dataset.toeicAnnotationId)) {
          target = annotations.find((annotation) => annotation.id === mark.dataset.toeicAnnotationId);
        }
      }

      if (target) {
        erasedIdsRef.current.add(target.id);
        void deleteToeicAnnotation(target.id)
          .then(() => onDeleted(target.id))
          .catch((cause) => {
            erasedIdsRef.current.delete(target.id);
            onError(cause instanceof Error ? cause.message : 'Không thể xóa annotator.');
          });
      }
    },
    [annotations, onDeleted, onError, shapeAnnotations],
  );

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !surfaceRef.current) return;
    const point = pointFromEvent(event, surfaceRef.current);

    if (tool === 'eraser') {
      event.preventDefault();
      erasingRef.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      eraseAt(event.clientX, event.clientY, point);
      return;
    }

    if (tool === 'text' || tool === 'sticky') {
      const preferredW = tool === 'sticky' ? 0.24 : 0.22;
      const preferredH = tool === 'sticky' ? 0.14 : 0.06;
      const anchorEl = findAnchorElementAtPoint(surfaceRef.current.parentElement, event.clientX, event.clientY);
      const anchorId = anchorEl?.dataset.toeicAnchorId ?? null;
      const box = anchorEl
        ? computeNormalizedBoxInRect(event.clientX, event.clientY, anchorEl.getBoundingClientRect(), preferredW, preferredH)
        : computeNormalizedBoxInRect(event.clientX, event.clientY, surfaceRef.current.getBoundingClientRect(), preferredW, preferredH);
      setDraftText({
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        kind: tool,
        expanded: tool === 'sticky',
        anchorId,
      });
      setText('');
      return;
    }

    if (!drawing) return;
    event.preventDefault();
    drawingActiveRef.current = true;
    pointsRef.current = [point];
    event.currentTarget.setPointerCapture?.(event.pointerId);

    if (tool === 'pen' && livePathRef.current) {
      livePathRef.current.setAttribute('d', `M ${point.x} ${point.y}`);
    } else if (tool === 'arrow' && liveLineRef.current) {
      liveLineRef.current.setAttribute('x1', String(point.x));
      liveLineRef.current.setAttribute('y1', String(point.y));
      liveLineRef.current.setAttribute('x2', String(point.x));
      liveLineRef.current.setAttribute('y2', String(point.y));
      liveLineRef.current.style.opacity = '1';
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!surfaceRef.current) return;

    if (tool === 'eraser' && erasingRef.current) {
      const point = pointFromEvent(event, surfaceRef.current);
      eraseAt(event.clientX, event.clientY, point);
      return;
    }

    if (!drawing || !drawingActiveRef.current || pointsRef.current.length === 0) return;
    const next = pointFromEvent(event, surfaceRef.current);

    if (tool === 'pen') {
      const prev = pointsRef.current[pointsRef.current.length - 1];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      // Skip micro-jitter points (< 0.15% movement) for smoother curves & lighter payloads
      if (dx * dx + dy * dy < 0.0000025) return;
      pointsRef.current.push(next);
      livePathRef.current?.setAttribute('d', pointsToSmoothPath(pointsRef.current));
    } else if (tool === 'rectangle' && liveRectRef.current) {
      const start = pointsRef.current[0];
      pointsRef.current = [start, next];
      liveRectRef.current.setAttribute('x', String(Math.min(start.x, next.x)));
      liveRectRef.current.setAttribute('y', String(Math.min(start.y, next.y)));
      liveRectRef.current.setAttribute('width', String(Math.abs(next.x - start.x)));
      liveRectRef.current.setAttribute('height', String(Math.abs(next.y - start.y)));
    } else if (tool === 'arrow' && liveLineRef.current) {
      const start = pointsRef.current[0];
      pointsRef.current = [start, next];
      liveLineRef.current.setAttribute('x2', String(next.x));
      liveLineRef.current.setAttribute('y2', String(next.y));
      liveLineRef.current.style.opacity = '1';
    }
  };

  const onPointerUp = () => {
    if (erasingRef.current) {
      erasingRef.current = false;
      return;
    }
    if (!drawingActiveRef.current) return;
    drawingActiveRef.current = false;

    const pts = pointsRef.current;
    pointsRef.current = [];
    clearLivePreview();

    if (pts.length < 2) return;
    const [start, end] = [pts[0], pts[pts.length - 1]];
    if (tool === 'pen') void create({ kind: 'freehand', points: pts }, 'pen');
    if (tool === 'rectangle') {
      void create(
        {
          kind: 'box',
          x: Math.min(start.x, end.x),
          y: Math.min(start.y, end.y),
          width: Math.abs(end.x - start.x),
          height: Math.abs(end.y - start.y),
        },
        'rectangle',
      );
    }
    if (tool === 'arrow') {
      void create({ kind: 'arrow', x1: start.x, y1: start.y, x2: end.x, y2: end.y }, 'arrow');
    }
  };

  const saveDraftText = async () => {
    if (!draftText) return;
    const trimmed = text.trim();
    const editingTarget = draftText.editingId
      ? shapeAnnotations.find((item) => item.id === draftText.editingId)
      : null;

    setDraftText(null);
    setText('');

    if (!trimmed) return;
    const nextGeom = {
      kind: 'box' as const,
      x: draftText.x,
      y: draftText.y,
      width: draftText.width,
      height: draftText.height,
    };
    if (editingTarget) {
      const targetComment = draftText.anchorId ?? editingTarget.comment ?? makeSurfaceComment(surfaceId);
      await replaceBoxAnnotation(
        editingTarget,
        nextGeom,
        trimmed,
        targetComment,
        questionIdFromAnchor(draftText.anchorId, editingTarget.questionId ?? questionId),
      );
    } else {
      const targetComment = draftText.anchorId ?? makeSurfaceComment(surfaceId);
      await create(
        nextGeom,
        draftText.kind,
        trimmed,
        undefined,
        undefined,
        targetComment,
        questionIdFromAnchor(draftText.anchorId, questionId),
      );
    }
  };

  const startItemDrag = (event: React.PointerEvent<HTMLElement>, annotation: ToeicTextAnnotation) => {
    if (event.button !== 0 || annotation.geometry?.kind !== 'box') return;
    if (tool === 'eraser') {
      event.stopPropagation();
      void deleteToeicAnnotation(annotation.id)
        .then(() => onDeleted(annotation.id))
        .catch((cause) => onError(cause instanceof Error ? cause.message : 'Không thể xóa annotator.'));
      return;
    }
    if (tool !== 'select' && tool !== 'text' && tool !== 'sticky') return;
    event.stopPropagation();
    event.preventDefault();
    itemDragRef.current = {
      id: annotation.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origX: annotation.geometry.x,
      origY: annotation.geometry.y,
      moved: false,
      el: event.currentTarget,
      annotation,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const moveItemDrag = (event: React.PointerEvent<HTMLElement>) => {
    const active = itemDragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const dx = event.clientX - active.startClientX;
    const dy = event.clientY - active.startClientY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) active.moved = true;
    if (active.moved) {
      active.el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    }
  };

  const endItemDrag = (event: React.PointerEvent<HTMLElement>) => {
    const active = itemDragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    itemDragRef.current = null;

    const geom = active.annotation.geometry;
    if (geom?.kind !== 'box') {
      active.el.style.transform = '';
      return;
    }

    if (!active.moved) {
      active.el.style.transform = '';
      // Single click opens inline edit
      const placement = parseAnnotationPlacement(active.annotation.comment);
      setDraftText({
        x: geom.x,
        y: geom.y,
        width: geom.width,
        height: geom.height,
        kind: active.annotation.annotationType === 'sticky' ? 'sticky' : 'text',
        expanded: true,
        anchorId: placement.anchorId,
        editingId: active.annotation.id,
      });
      setText(active.annotation.textContent ?? '');
      return;
    }

    if (!surfaceRef.current) {
      active.el.style.transform = '';
      return;
    }

    // Measure the element's exact dropped position while transform is still applied
    // and keep transform frozen until the replacement annotation replaces this DOM node (zero snap-back).
    const droppedRect = active.el.getBoundingClientRect();
    const centerX = droppedRect.left + droppedRect.width / 2;
    const centerY = droppedRect.top + droppedRect.height / 2;
    const targetAnchorEl = findAnchorElementAtPoint(surfaceRef.current.parentElement, centerX, centerY);
    const targetAnchorId = targetAnchorEl?.dataset.toeicAnchorId ?? null;
    const targetRect = (targetAnchorEl ?? surfaceRef.current).getBoundingClientRect();
    const nextBox = computeNormalizedBoxInRect(droppedRect.left, droppedRect.top, targetRect, geom.width, geom.height);
    const nextComment = targetAnchorId ?? makeSurfaceComment(surfaceId);
    const nextQuestionId = questionIdFromAnchor(targetAnchorId, active.annotation.questionId ?? questionId);
    void replaceBoxAnnotation(
      active.annotation,
      nextBox,
      active.annotation.textContent ?? '',
      nextComment,
      nextQuestionId,
    ).catch(() => {
      active.el.style.transform = '';
    });
  };

  const canInteractItems = tool === 'select' || tool === 'text' || tool === 'sticky' || tool === 'eraser';
  const surfaceCursor =
    tool === 'eraser'
      ? ERASER_CURSOR
      : drawing
        ? 'crosshair'
        : tool === 'text' || tool === 'sticky'
          ? 'text'
          : undefined;

  const resolveAnchorNode = (anchorId: string | null): HTMLElement | null => {
    if (!anchorId || !portalHost) return null;
    const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(anchorId) : anchorId.replace(/"/g, '\\"');
    return portalHost.querySelector<HTMLElement>(`[data-toeic-anchor-id="${escaped}"]`);
  };

  const arrowMarkerId = `toeic-annotator-arrow-${surfaceId}`;

  const renderDraftOverlay = () => {
    if (!draftText) return null;
    const draftNode = (
      <>
        {draftText.kind === 'text' && !draftText.expanded && (
          <button
            type="button"
            data-toeic-text-trigger
            aria-label="Mở ô nhập văn bản annotator"
            style={{ left: `${draftText.x * 100}%`, top: `${draftText.y * 100}%`, color }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              setDraftText((current) => (current ? { ...current, expanded: true } : null));
            }}
            className="toeic-popover pointer-events-auto absolute z-30 inline-flex min-h-7 items-center justify-center rounded-md bg-[#1E293B]/90 px-2.5 py-0.5 text-sm font-black tracking-widest shadow-md ring-1 ring-white/20 hover:bg-[#0F172A]"
          >
            ...
          </button>
        )}

        {draftText.kind === 'text' && draftText.expanded && (
          <form
            className="toeic-popover pointer-events-auto absolute z-30 flex items-center gap-1 rounded-lg border-2 border-sky-400 bg-white px-2 py-1 shadow-lg"
            style={{ left: `${draftText.x * 100}%`, top: `${draftText.y * 100}%` }}
            onPointerDown={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              void saveDraftText();
            }}
          >
            <label className="sr-only" htmlFor="toeic-annotator-text">
              Nội dung annotator
            </label>
            <input
              id="toeic-annotator-text"
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={500}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setDraftText(null);
                  event.stopPropagation();
                }
              }}
              onBlur={() => {
                if (text.trim()) void saveDraftText();
                else setDraftText(null);
              }}
              placeholder="Nhập rồi Enter"
              className="w-44 bg-transparent text-sm font-semibold text-[#493B42] outline-none placeholder:text-slate-400"
            />
          </form>
        )}

        {draftText.kind === 'sticky' && (
          <div
            className="toeic-popover pointer-events-auto absolute z-30 w-56 rounded-xl bg-[#FEF08A] p-3 shadow-xl ring-1 ring-amber-300"
            style={{ left: `${draftText.x * 100}%`, top: `${draftText.y * 100}%` }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Đóng ghi chú dán"
              onClick={() => {
                setDraftText(null);
                setText('');
              }}
              className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow-md hover:bg-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <label className="sr-only" htmlFor="toeic-annotator-sticky">
              Nội dung ghi chú dán
            </label>
            <textarea
              id="toeic-annotator-sticky"
              autoFocus
              rows={3}
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={500}
              placeholder="Ghi chú..."
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setDraftText(null);
                  event.stopPropagation();
                } else if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                  event.preventDefault();
                  void saveDraftText();
                }
              }}
              onBlur={() => {
                if (text.trim()) void saveDraftText();
              }}
              className="w-full resize-none bg-transparent text-sm font-medium leading-5 text-[#493B42] outline-none placeholder:text-amber-700/60"
            />
          </div>
        )}
      </>
    );
    const anchorTarget = resolveAnchorNode(draftText.anchorId);
    return anchorTarget ? createPortal(draftNode, anchorTarget) : draftNode;
  };

  return (
    <div
      ref={surfaceRef}
      style={{ cursor: surfaceCursor }}
      className={`absolute inset-0 z-20 ${
        tool === 'select' || tool === 'highlight' || tool === 'underline'
          ? 'pointer-events-none'
          : 'pointer-events-auto touch-none'
      }`}
      data-toeic-annotation-surface={surfaceId}
      aria-label={`Vùng vẽ annotator (${surfaceId})`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {visible && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
          preserveAspectRatio="none"
          viewBox="0 0 1 1"
        >
          <defs>
            <marker
              id={arrowMarkerId}
              markerWidth="10"
              markerHeight="10"
              refX="8"
              refY="5"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path d="M 0 1 L 9 5 L 0 9 z" fill="context-stroke" />
            </marker>
          </defs>
          {shapeAnnotations.map((annotation) => {
            const geometry = annotation.geometry;
            if (!geometry) return null;
            const pxWidth = Math.max(1.5, Math.min(6, annotation.strokeWidth));
            if (geometry.kind === 'freehand') {
              return (
                <path
                  key={annotation.id}
                  data-toeic-annotation-path={annotation.id}
                  d={pointsToSmoothPath(geometry.points)}
                  fill="none"
                  stroke={annotation.color}
                  strokeWidth={pxWidth}
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            }
            if (geometry.kind === 'box') {
              if (annotation.annotationType === 'text' || annotation.annotationType === 'sticky') return null;
              return (
                <rect
                  key={annotation.id}
                  x={geometry.x}
                  y={geometry.y}
                  width={geometry.width}
                  height={geometry.height}
                  fill="transparent"
                  stroke={annotation.color}
                  strokeWidth={pxWidth}
                  vectorEffect="non-scaling-stroke"
                  rx="0.008"
                />
              );
            }
            return (
              <line
                key={annotation.id}
                x1={geometry.x1}
                y1={geometry.y1}
                x2={geometry.x2}
                y2={geometry.y2}
                stroke={annotation.color}
                strokeWidth={pxWidth}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                markerEnd={`url(#${arrowMarkerId})`}
              />
            );
          })}
          {/* Live GPU-mutated preview shapes (zero React re-renders during drag) */}
          <path
            ref={livePathRef}
            d=""
            fill="none"
            stroke={color}
            strokeWidth={Math.max(1.5, Math.min(6, strokeWidth))}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            ref={liveRectRef}
            x="0"
            y="0"
            width="0"
            height="0"
            fill="transparent"
            stroke={color}
            strokeWidth={Math.max(1.5, Math.min(6, strokeWidth))}
            vectorEffect="non-scaling-stroke"
            rx="0.008"
          />
          <line
            ref={liveLineRef}
            x1="0"
            y1="0"
            x2="0"
            y2="0"
            style={{ opacity: 0 }}
            stroke={color}
            strokeWidth={Math.max(1.5, Math.min(6, strokeWidth))}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            markerEnd={`url(#${arrowMarkerId})`}
          />
        </svg>
      )}

      {visible &&
        shapeAnnotations.map((annotation) => {
          if (annotation.geometry?.kind !== 'box' || !annotation.textContent) return null;
          if (draftText?.editingId === annotation.id) return null;
          const isSticky = annotation.annotationType === 'sticky';
          const placement = parseAnnotationPlacement(annotation.comment);
          const anchorTarget = resolveAnchorNode(placement.anchorId);
          const itemNode = (
            <div
              key={annotation.id}
              data-toeic-annotation-id={annotation.id}
              onPointerDown={(event) => startItemDrag(event, annotation)}
              onPointerMove={moveItemDrag}
              onPointerUp={endItemDrag}
              onClick={(event) => event.stopPropagation()}
              title="Bấm để sửa · Kéo để di chuyển"
              style={{
                left: `${annotation.geometry.x * 100}%`,
                top: `${annotation.geometry.y * 100}%`,
              }}
              className={`group absolute z-25 select-none will-change-transform ${
                canInteractItems ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
              } ${
                isSticky
                  ? 'min-h-[84px] w-52 max-w-[70vw] rounded-xl bg-[#FEF08A] p-3 text-sm font-medium leading-5 text-[#493B42] shadow-md ring-1 ring-amber-300/80'
                  : 'max-w-[260px] rounded-md bg-transparent px-1 py-0.5 text-sm font-bold hover:ring-1 hover:ring-pink-300/60'
              }`}
            >
              <span
                className="block whitespace-pre-wrap break-words"
                style={!isSticky ? { color: annotation.color } : undefined}
              >
                {annotation.textContent}
              </span>
              {canInteractItems && (
                <button
                  type="button"
                  aria-label={isSticky ? 'Xóa ghi chú dán' : 'Xóa chữ annotator'}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    void deleteToeicAnnotation(annotation.id)
                      .then(() => onDeleted(annotation.id))
                      .catch((cause) => onError(cause instanceof Error ? cause.message : 'Không thể xóa annotator.'));
                  }}
                  className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          );
          return anchorTarget ? createPortal(itemNode, anchorTarget, annotation.id) : itemNode;
        })}

      {renderDraftOverlay()}
    </div>
  );
}
