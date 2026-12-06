'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Eraser,
  Eye,
  GripVertical,
  Hand,
  Highlighter,
  Palette,
  PenLine,
  Redo2,
  RotateCcw,
  Square,
  StickyNote,
  Trash2,
  Type,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import type { ToeicTextSelectionDraft } from '../services/toeicAnnotationAnchoring';
import { createToeicAnnotatorAnnotation, deleteToeicAnnotation } from '../services/toeicToolService';
import { TOEIC_ANNOTATION_COLORS } from '../services/toeicAnnotator';
import type { ToeicAnnotationTool, ToeicTextAnnotation } from '../toolContracts';

function Button({
  label,
  active = false,
  disabled = false,
  onClick,
  onTooltipEnter,
  onTooltipLeave,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  onTooltipEnter?: (label: string, el: HTMLElement) => void;
  onTooltipLeave?: () => void;
  children: React.ReactNode;
}) {
  const tipText = disabled ? `${label} — chưa hỗ trợ trong phiên này` : label;
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={() => {
        onTooltipLeave?.();
        onClick?.();
      }}
      onMouseEnter={(event) => onTooltipEnter?.(tipText, event.currentTarget)}
      onMouseLeave={onTooltipLeave}
      onFocus={(event) => onTooltipEnter?.(tipText, event.currentTarget)}
      onBlur={onTooltipLeave}
      className={`toeic-pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
        active ? 'bg-[#F472B6] text-white shadow-sm' : 'text-[#493B42] hover:bg-pink-50'
      } ${disabled ? 'cursor-not-allowed opacity-40' : ''}`}
    >
      {children}
    </button>
  );
}

function annotationInput(annotation: ToeicTextAnnotation) {
  return {
    testId: annotation.testId,
    questionId: annotation.questionId,
    passageId: annotation.passageId,
    documentIndex: annotation.documentIndex,
    startOffset: annotation.startOffset,
    endOffset: annotation.endOffset,
    quote: annotation.quote,
    annotationType: annotation.annotationType,
    color: annotation.color,
    strokeWidth: annotation.strokeWidth,
    geometry: annotation.geometry,
    textContent: annotation.textContent,
    comment: annotation.comment,
  };
}

export function ToeicAnnotatorToolbar({
  testId,
  annotations,
  selection,
  mode,
  color,
  strokeWidth,
  annotationsVisible,
  onCreated,
  onDeleted,
  onClearSelection,
  onClose,
  onModeChange,
  onColorChange,
  onStrokeWidthChange,
  onToggleVisibility,
  onDeleteCurrentQuestion,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: {
  testId: string;
  annotations: ReadonlyArray<ToeicTextAnnotation>;
  selection: ToeicTextSelectionDraft | null;
  mode: ToeicAnnotationTool;
  color: string;
  strokeWidth: number;
  annotationsVisible: boolean;
  onCreated: (annotation: ToeicTextAnnotation) => void;
  onDeleted: (id: string) => void;
  onClearSelection: () => void;
  onClose: () => void;
  onModeChange: (mode: ToeicAnnotationTool) => void;
  onColorChange: (color: string) => void;
  onStrokeWidthChange: (width: number) => void;
  onToggleVisibility: () => void;
  onDeleteCurrentQuestion: () => Promise<void>;
  onUndo?: () => Promise<void>;
  onRedo?: () => Promise<void>;
  canUndo?: boolean;
  canRedo?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; offsetX: number; offsetY: number; width: number; height: number } | null>(null);
  const [position, setPosition] = useState({ x: 16, y: 120 });
  const latestPosRef = useRef(position);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<ReadonlyArray<ToeicTextAnnotation>>([]);
  const [redoStack, setRedoStack] = useState<ReadonlyArray<ToeicTextAnnotation>>([]);

  // Instant-subsequent tooltip group (Emil Design Eng): 300ms first hover, 0ms adjacent hovers
  const [tooltip, setTooltip] = useState<{ text: string; top: number } | null>(null);
  const tooltipWarmRef = useRef(false);
  const openTimerRef = useRef<number | null>(null);
  const coolTimerRef = useRef<number | null>(null);

  useEffect(() => {
    latestPosRef.current = position;
  }, [position]);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) window.clearTimeout(openTimerRef.current);
      if (coolTimerRef.current !== null) window.clearTimeout(coolTimerRef.current);
    };
  }, []);

  const showTooltip = (text: string, el: HTMLElement) => {
    if (drag.current) return;
    if (coolTimerRef.current !== null) {
      window.clearTimeout(coolTimerRef.current);
      coolTimerRef.current = null;
    }
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    const containerRect = railRef.current?.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const top = containerRect ? elRect.top - containerRect.top + elRect.height / 2 : 0;

    if (tooltipWarmRef.current) {
      setTooltip({ text, top });
      return;
    }
    openTimerRef.current = window.setTimeout(() => {
      tooltipWarmRef.current = true;
      setTooltip({ text, top });
      openTimerRef.current = null;
    }, 300);
  };

  const hideTooltip = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (coolTimerRef.current !== null) {
      window.clearTimeout(coolTimerRef.current);
      coolTimerRef.current = null;
    }
    setTooltip(null);
    coolTimerRef.current = window.setTimeout(() => {
      tooltipWarmRef.current = false;
      coolTimerRef.current = null;
    }, 150);
  };

  const scoped = selection?.questionId
    ? annotations.filter((item) => item.questionId === selection.questionId)
    : selection?.passageId
      ? annotations.filter((item) => item.passageId === selection.passageId)
      : annotations;

  const clamp = (x: number, y: number, width?: number, height?: number) => {
    const rect = railRef.current?.getBoundingClientRect();
    const w = width ?? rect?.width ?? 88;
    const h = height ?? rect?.height ?? 340;
    return {
      x: Math.max(8, Math.min(x, window.innerWidth - w - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - h - 8)),
    };
  };

  // Smooth 60/120fps GPU drag: mutate transform directly during pointermove (0 React re-renders),
  // commit final position once on pointerup/pointercancel.
  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = railRef.current?.getBoundingClientRect();
    if (event.button !== 0 || !rect) return;
    event.preventDefault();
    hideTooltip();
    drag.current = {
      id: event.pointerId,
      offsetX: event.clientX - latestPosRef.current.x,
      offsetY: event.clientY - latestPosRef.current.y,
      width: rect.width,
      height: rect.height,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const moveDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const activeDrag = drag.current;
    if (!activeDrag || activeDrag.id !== event.pointerId) return;
    const next = clamp(
      event.clientX - activeDrag.offsetX,
      event.clientY - activeDrag.offsetY,
      activeDrag.width,
      activeDrag.height,
    );
    latestPosRef.current = next;
    if (ref.current) {
      ref.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
    }
  };

  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setPosition(latestPosRef.current);
  };

  const setTool = (next: ToeicAnnotationTool) => {
    onModeChange(next);
  };
  const undo = async () => {
    const item = undoStack.at(-1);
    if (!item) return;
    try {
      await deleteToeicAnnotation(item.id);
      onDeleted(item.id);
      setUndoStack((current) => current.slice(0, -1));
      setRedoStack((current) => [...current, item]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể hoàn tác.');
    }
  };
  const redo = async () => {
    const item = redoStack.at(-1);
    if (!item) return;
    try {
      const restored = await createToeicAnnotatorAnnotation(annotationInput(item));
      onCreated(restored);
      setRedoStack((current) => current.slice(0, -1));
      setUndoStack((current) => [...current, restored]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể làm lại.');
    }
  };
  const selected = selection
    ? annotations.find(
        (item) =>
          item.questionId === selection.questionId &&
          item.passageId === selection.passageId &&
          item.quote.trim() === selection.quote.trim(),
      )
    : null;

  const flipLeft = typeof window !== 'undefined' && position.x > window.innerWidth / 2;

  return (
    <div
      ref={ref}
      className={`fixed left-0 top-0 z-[70] flex items-start gap-2 will-change-transform ${flipLeft ? 'flex-row-reverse' : ''}`}
      style={{ transform: `translate3d(${position.x}px, ${position.y}px, 0)` }}
    >
      <div ref={railRef} className="relative">
        <div
          className="w-[88px] rounded-2xl border border-pink-200 bg-white p-2 shadow-2xl shadow-slate-950/20"
          aria-label="Thanh công cụ Annotator"
        >
          <div className="mb-1.5 flex w-full items-center justify-between border-b border-pink-100 pb-1">
            <div
              role="button"
              tabIndex={0}
              aria-label="Kéo thanh công cụ Annotator"
              title="Kéo để di chuyển"
              className="flex h-7 w-7 cursor-grab select-none items-center justify-center rounded-lg text-pink-900/75 hover:bg-pink-50 hover:text-pink-700 active:cursor-grabbing"
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onLostPointerCapture={endDrag}
              onKeyDown={(event) => {
                const step = 16;
                if (event.key === 'ArrowLeft') setPosition((p) => clamp(p.x - step, p.y));
                if (event.key === 'ArrowRight') setPosition((p) => clamp(p.x + step, p.y));
                if (event.key === 'ArrowUp') setPosition((p) => clamp(p.x, p.y - step));
                if (event.key === 'ArrowDown') setPosition((p) => clamp(p.x, p.y + step));
              }}
            >
              <GripVertical className="h-4 w-4" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng Annotator"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-pink-900/75 hover:bg-pink-50 hover:text-pink-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 place-items-center gap-1">
            {/* Group 1: Chọn & Đánh dấu */}
            <Button label="Chọn và di chuyển" active={mode === 'select'} onClick={() => setTool('select')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Hand className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label="Highlight" active={mode === 'highlight'} onClick={() => setTool('highlight')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Highlighter className={mode === 'highlight' ? 'h-4 w-4' : 'h-4 w-4 text-amber-600'} aria-hidden="true" />
            </Button>
            <Button label="Gạch chân" active={mode === 'underline'} onClick={() => setTool('underline')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Underline className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label="Vẽ tự do" active={mode === 'pen'} onClick={() => setTool('pen')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <PenLine className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label="Tẩy annotation" active={mode === 'eraser'} onClick={() => setTool('eraser')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Eraser className="h-4 w-4" aria-hidden="true" />
            </Button>
            <label
              className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#493B42] hover:bg-pink-50 focus-within:ring-2 focus-within:ring-sky-300"
              onMouseEnter={(event) => showTooltip('Chọn màu annotator', event.currentTarget)}
              onMouseLeave={hideTooltip}
              onFocus={(event) => showTooltip('Chọn màu annotator', event.currentTarget)}
              onBlur={hideTooltip}
            >
              <Palette className="h-4 w-4" aria-hidden="true" />
              <span aria-hidden="true" className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border border-slate-400" style={{ backgroundColor: color }} />
              <input type="color" value={color} onChange={(event) => onColorChange(event.target.value)} className="sr-only" aria-label="Chọn màu annotator" />
            </label>

            <div role="separator" className="col-span-2 my-0.5 h-px w-full bg-pink-100" />

            {/* Group 2: Chú thích & Hình */}
            <Button label="Thêm văn bản" active={mode === 'text'} onClick={() => setTool('text')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Type className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label="Thêm ghi chú" active={mode === 'sticky'} onClick={() => setTool('sticky')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <StickyNote className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label="Vẽ hình chữ nhật" active={mode === 'rectangle'} onClick={() => setTool('rectangle')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Square className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label="Vẽ mũi tên" active={mode === 'arrow'} onClick={() => setTool('arrow')} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            <div role="separator" className="col-span-2 my-0.5 h-px w-full bg-pink-100" />

            {/* Group 3: Lịch sử & Quản lý */}
            <Button label="Hoàn tác" disabled={canUndo === undefined ? !undoStack.length : !canUndo} onClick={() => void (onUndo ? onUndo() : undo())} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label="Làm lại" disabled={canRedo === undefined ? !redoStack.length : !canRedo} onClick={() => void (onRedo ? onRedo() : redo())} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Redo2 className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label={annotationsVisible ? 'Ẩn annotation' : 'Hiện annotation'} active={annotationsVisible} onClick={onToggleVisibility} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <Eye className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button label="Mở danh sách annotation" active={detailsOpen} onClick={() => setDetailsOpen((value) => !value)} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              label="Xóa annotation đã chọn"
              disabled={!selected}
              onClick={() => {
                if (selected) {
                  void deleteToeicAnnotation(selected.id)
                    .then(() => {
                      onDeleted(selected.id);
                      onClearSelection();
                    })
                    .catch((cause) => setError(cause instanceof Error ? cause.message : 'Không thể xóa.'));
                }
              }}
              onTooltipEnter={showTooltip}
              onTooltipLeave={hideTooltip}
            >
              <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
            </Button>
            <Button label="Xóa tất cả đánh dấu câu này" onClick={() => void onDeleteCurrentQuestion()} onTooltipEnter={showTooltip} onTooltipLeave={hideTooltip}>
              <RotateCcw className="h-4 w-4 text-rose-700" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {tooltip && (
          <div
            role="tooltip"
            style={{ top: tooltip.top }}
            className={`pointer-events-none absolute z-[75] -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#493B42] px-2.5 py-1 text-xs font-semibold text-white shadow-lg ${
              flipLeft ? 'right-[96px]' : 'left-[96px]'
            }`}
          >
            {tooltip.text}
          </div>
        )}
      </div>

      {detailsOpen && (
        <div
          className={`toeic-popover w-80 max-w-[calc(100vw-112px)] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl shadow-slate-950/20 ${
            flipLeft ? 'origin-top-right' : 'origin-top-left'
          }`}
        >
          <div className="mb-3 flex items-center gap-2">
            <label className="text-xs font-bold text-slate-600" htmlFor="toeic-annotation-stroke">
              Độ dày
            </label>
            <select
              id="toeic-annotation-stroke"
              value={strokeWidth}
              onChange={(event) => onStrokeWidthChange(Number(event.target.value))}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
            >
              <option value="1">Mảnh</option>
              <option value="2">Vừa</option>
              <option value="4">Dày</option>
              <option value="6">Rất dày</option>
            </select>
            <div className="flex gap-1">
              {TOEIC_ANNOTATION_COLORS.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-label={`Màu ${item}`}
                  aria-pressed={color === item}
                  onClick={() => onColorChange(item)}
                  className="h-5 w-5 rounded-full border-2 border-white ring-1 ring-slate-200"
                  style={{ backgroundColor: item }}
                />
              ))}
            </div>
          </div>
          {scoped.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Đánh dấu đã lưu</p>
              {scoped.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-2 rounded-xl border border-[#FCE7F3] bg-white p-2 text-sm text-[#493B42]">
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border border-slate-300" style={{ backgroundColor: item.color }} />
                    <span className="break-words">{item.textContent ?? item.quote}</span>
                  </span>
                  <button
                    type="button"
                    aria-label="Xóa đánh dấu"
                    onClick={() =>
                      void deleteToeicAnnotation(item.id)
                        .then(() => onDeleted(item.id))
                        .catch((cause) => setError(cause instanceof Error ? cause.message : 'Không thể xóa.'))
                    }
                    className="rounded-lg p-1 text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {error && (
            <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
