"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  BookOpen,
  CheckSquare,
  Check,
  Highlighter,
  LoaderCircle,
  Italic,
  List,
  ListOrdered,
  PenLine,
  RotateCcw,
  Save,
  Strikethrough,
  Type,
  Trash2,
  Underline,
} from "lucide-react";
import type {
  ToeicPracticeFeedback,
} from "../learningContracts";
import type {
  ToeicNote,
  ToeicTextAnnotation,
  ToeicAnnotationTool,
} from "../toolContracts";
import {
  deleteToeicNote,
  listToeicNotes,
  upsertToeicNote,
} from "../services/toeicToolService";
import {
  evaluateDictation,
  type ToeicDictationComparison,
} from "../services/toeicDictation";
import type { ToeicTextSelectionDraft } from "../services/toeicAnnotationAnchoring";
import {
  getToeicRichNotePlainText,
  isToeicRichNoteEmpty,
  parseStoredToeicNoteContent,
  parseToeicNoteHtml,
  richNoteDocumentToHtml,
  serializeToeicRichNoteDocument,
  toggleToeicChecklist,
} from "../services/toeicRichNote";
import { ToeicAnnotatorToolbar } from "./ToeicAnnotatorToolbar";

type Tool = "notes" | "annotation";

function ToolButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`toeic-pressable inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] sm:flex-none ${active ? "border-[#F9A8D4] bg-[#FCE7F3] text-[#9D174D] shadow-2xs" : "border-transparent text-[#6D5561] hover:bg-white hover:text-[#9D174D]"}`}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

function NoteFormatButton({
  label,
  title,
  active,
  onMouseDown,
  children,
}: {
  label: string;
  title: string;
  active: boolean;
  onMouseDown: (event: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={onMouseDown}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#493B42] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50 ${active ? "bg-[#FCE7F3] text-[#9D174D]" : "hover:bg-[#FFF1F2]"}`}
    >
      {children}
    </button>
  );
}

export function ToeicNotesPanel({
  testId,
  questionId,
  compactHeader = false,
}: {
  testId: string;
  questionId: string | null;
  compactHeader?: boolean;
}) {
  const [notes, setNotes] = useState<ReadonlyArray<ToeicNote>>([]);
  const [content, setContent] = useState("");
  const [activeFormats, setActiveFormats] = useState({ bold: false, italic: false, underline: false, strike: false });
  const editorRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = useMemo(
    () =>
      notes.find((note) =>
        questionId ? note.questionId === questionId : note.questionId === null,
      ) ?? null,
    [notes, questionId],
  );
  const editorHtml = useMemo(() => richNoteDocumentToHtml(parseStoredToeicNoteContent(current?.content ?? "")), [current?.content]);
  useEffect(() => {
    let active = true;
    void listToeicNotes(testId)
      .then((value) => {
        if (!active) return;
        setNotes(value);
        setContent(
          value.find((note) =>
            questionId
              ? note.questionId === questionId
              : note.questionId === null,
          )?.content ?? "",
        );
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : "Không thể tải ghi chú.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [questionId, testId]);
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== editorHtml) editorRef.current.innerHTML = editorHtml;
  }, [current?.content, editorHtml]);
  const refreshFormats = () => {
    if (typeof document === "undefined") return;
    setActiveFormats({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      strike: document.queryCommandState("strikeThrough"),
    });
  };
  const runFormatCommand = (command: "bold" | "italic" | "underline" | "strikeThrough" | "insertUnorderedList" | "insertOrderedList") => (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const editor = editorRef.current;
    editor?.focus();
    document.execCommand(command);
    setContent(editor?.textContent ?? "");
    refreshFormats();
  };
  const toggleChecklistFormat = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const editor = editorRef.current;
    if (!editor) return;
    toggleToeicChecklist(editor);
    setContent(editor.textContent ?? "");
  };
  const save = async () => {
    if (!content.trim()) {
      setError("Ghi chú không được để trống.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const richDocument = parseToeicNoteHtml(editorRef.current?.innerHTML ?? editorHtml);
      if (isToeicRichNoteEmpty(richDocument)) {
        setError("Ghi chú không được để trống.");
        return;
      }
      const richContent = serializeToeicRichNoteDocument(richDocument);
      const saved = await upsertToeicNote({ testId, questionId, content: richContent });
      setNotes((currentNotes) => [
        ...currentNotes.filter((note) => note.id !== saved.id),
        saved,
      ]);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Không thể lưu ghi chú.",
      );
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!current) return;
    setBusy(true);
    setError(null);
    try {
      await deleteToeicNote(current.id);
      setNotes((currentNotes) =>
        currentNotes.filter((note) => note.id !== current.id),
      );
      setContent("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Không thể xóa ghi chú.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-1 flex-col gap-3">
      {!compactHeader && (
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-[#493B42]">
              {questionId ? "Ghi chú câu hỏi" : "Ghi chú bài thi"}
            </h3>
            <p className="text-xs text-gray-500">
              Lưu trên tài khoản, có thể tiếp tục trên thiết bị khác.
            </p>
          </div>
          {current && (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={busy}
              className="inline-flex min-h-10 items-center gap-1 rounded-xl px-2 text-xs font-bold text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Xóa
            </button>
          )}
        </div>
      )}
      {loading ? (
        <div
          className="flex items-center gap-2 text-sm text-gray-500"
          role="status"
        >
          <LoaderCircle
            className="h-4 w-4 animate-spin text-[#F472B6]"
            aria-hidden="true"
          />{" "}
          Đang tải ghi chú…
        </div>
      ) : (
        <>
          <label className="sr-only" htmlFor="toeic-rich-note-editor">
            Nội dung ghi chú
          </label>
          <div className="flex flex-wrap items-center gap-1 border-b border-[#FCE7F3] pb-2" role="toolbar" aria-label="Định dạng ghi chú">
            <NoteFormatButton label="In đậm" title="In đậm (Ctrl/Cmd+B)" active={activeFormats.bold} onMouseDown={runFormatCommand("bold")}><Bold className="h-4 w-4" aria-hidden="true" /></NoteFormatButton>
            <NoteFormatButton label="In nghiêng" title="In nghiêng (Ctrl/Cmd+I)" active={activeFormats.italic} onMouseDown={runFormatCommand("italic")}><Italic className="h-4 w-4" aria-hidden="true" /></NoteFormatButton>
            <NoteFormatButton label="Gạch chân" title="Gạch chân (Ctrl/Cmd+U)" active={activeFormats.underline} onMouseDown={runFormatCommand("underline")}><Underline className="h-4 w-4" aria-hidden="true" /></NoteFormatButton>
            <NoteFormatButton label="Gạch ngang" title="Gạch ngang" active={activeFormats.strike} onMouseDown={runFormatCommand("strikeThrough")}><Strikethrough className="h-4 w-4" aria-hidden="true" /></NoteFormatButton>
            <span className="mx-1 h-5 w-px bg-[#FBCFE8]" aria-hidden="true" />
            <NoteFormatButton label="Danh sách dấu đầu dòng" title="Danh sách dấu đầu dòng" active={false} onMouseDown={runFormatCommand("insertUnorderedList")}><List className="h-4 w-4" aria-hidden="true" /></NoteFormatButton>
            <NoteFormatButton label="Danh sách đánh số" title="Danh sách đánh số" active={false} onMouseDown={runFormatCommand("insertOrderedList")}><ListOrdered className="h-4 w-4" aria-hidden="true" /></NoteFormatButton>
            <NoteFormatButton label="Danh sách checklist" title="Danh sách checklist" active={false} onMouseDown={toggleChecklistFormat}><CheckSquare className="h-4 w-4" aria-hidden="true" /></NoteFormatButton>
            {compactHeader && current && (
              <button
                type="button"
                onClick={() => void remove()}
                disabled={busy}
                aria-label="Xóa ghi chú"
                title="Xóa ghi chú"
                className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="relative flex-1">
            {!content.trim() && (
              <div className="pointer-events-none absolute inset-x-1 top-1 space-y-2 text-sm italic text-slate-400">
                <p>Viết ghi chú của bạn tại đây...</p>
                <p className="text-xs text-slate-400/80">Ctrl+B: in đậm · Ctrl+I: nghiêng · Ctrl+U: gạch chân</p>
              </div>
            )}
            <div
              id="toeic-rich-note-editor"
              ref={editorRef}
              contentEditable={!busy}
              role="textbox"
              aria-multiline="true"
              aria-label="Nội dung ghi chú"
              data-toeic-interactive-editor="true"
              suppressContentEditableWarning
              onInput={(event) => {
                setContent(event.currentTarget.textContent ?? "");
                refreshFormats();
              }}
              onClick={(event) => {
                if (event.target instanceof HTMLInputElement && event.target.matches('input[data-toeic-checklist-box="true"]')) {
                  setContent(event.currentTarget.textContent ?? "");
                }
              }}
              onKeyDown={(event) => {
                const key = event.key.toLowerCase();
                if ((event.ctrlKey || event.metaKey) && (key === "b" || key === "i" || key === "u")) {
                  event.preventDefault();
                  document.execCommand(key === "b" ? "bold" : key === "i" ? "italic" : "underline");
                  refreshFormats();
                }
              }}
              onKeyUp={refreshFormats}
              onMouseUp={refreshFormats}
              className="min-h-48 w-full rounded-xl bg-transparent p-1 text-sm leading-6 text-[#493B42] focus:outline-none [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_ul[data-toeic-list='checklist']]:list-none [&_ul[data-toeic-list='checklist']]:pl-0"
            />
          </div>
          <textarea
            id="toeic-note-legacy-editor"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={5000}
            rows={6}
            placeholder="Ghi lại mẹo, từ khóa hoặc điều cần ôn…"
            className="hidden"
          />
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#FCE7F3] pt-3">
            <span className="text-xs text-slate-500 tabular-nums note-text-counter" aria-live="polite">
              {getToeicRichNotePlainText(parseStoredToeicNoteContent(content)).length}/5000 ký tự
            </span>
            <span className="hidden" aria-live="polite">
              {content.length}/5000 ký tự
            </span>
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy || !content.trim()}
              className="toeic-pressable inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#EC4899] px-4 text-sm font-bold text-white hover:bg-[#DB2777] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden="true" />{" "}
              {busy ? "Đang lưu…" : "Lưu ghi chú"}
            </button>
          </div>
        </>
      )}
      {error && (
        <p
          className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function DictationTool({
  feedback,
}: {
  feedback: ToeicPracticeFeedback | null;
}) {
  const transcript = feedback?.transcript ?? null;
  const [input, setInput] = useState("");
  const [comparison, setComparison] = useState<ToeicDictationComparison | null>(
    null,
  );
  const [revealed, setRevealed] = useState(false);
  if (!transcript)
    return (
      <div className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600">
        Chính tả chỉ khả dụng trong Practice sau khi đã mở phản hồi có
        transcript.
      </div>
    );
  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-extrabold text-[#493B42]">Chính tả</h3>
        <p className="text-xs text-gray-500">
          Kết quả chỉ là luyện tập, không đổi đáp án hoặc điểm thi.
        </p>
      </div>
      <label className="sr-only" htmlFor="toeic-dictation-input">
        Nhập nội dung nghe được
      </label>
      <textarea
        id="toeic-dictation-input"
        value={input}
        onChange={(event) => {
          setInput(event.target.value);
          setComparison(null);
        }}
        rows={4}
        placeholder="Gõ lại câu bạn vừa nghe…"
        className="w-full resize-y rounded-2xl border border-[#FBCFE8] p-3 text-sm leading-6 focus:border-[#F472B6] focus:outline-none"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setComparison(evaluateDictation(transcript, input))}
          disabled={!input.trim()}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F472B6] px-4 text-sm font-bold text-white disabled:opacity-50"
        >
          <Check className="h-4 w-4" aria-hidden="true" /> Kiểm tra
        </button>
        <button
          type="button"
          onClick={() => setRevealed((value) => !value)}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#FBCFE8] px-4 text-sm font-bold text-[#9D174D]"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />{" "}
          {revealed ? "Ẩn transcript" : "Hiện transcript"}
        </button>
        <button
          type="button"
          onClick={() => {
            setInput("");
            setComparison(null);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#FCE7F3] px-3 text-sm font-bold text-gray-600"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Xóa
        </button>
      </div>
      {comparison && (
        <div
          className={`rounded-2xl p-4 text-sm ${comparison.isMatch ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}
          role="status"
        >
          <p className="font-extrabold">
            {comparison.isMatch
              ? "Khớp hoàn toàn"
              : `${comparison.matchingWords} từ khớp`}
          </p>
          {!comparison.isMatch && (
            <p className="mt-1">
              Thiếu: {comparison.missingWords.join(", ") || "không có"} · Dư:{" "}
              {comparison.extraWords.join(", ") || "không có"}
            </p>
          )}
        </div>
      )}
      {revealed && (
        <p
          className="rounded-xl bg-[#FFF8FA] p-3 text-sm leading-6 text-[#493B42]"
          aria-label="Transcript"
        >
          {transcript}
        </p>
      )}
    </div>
  );
}

export function ToeicLearningToolsPanel({
  testId,
  questionId,
  listening, exercise, onExercise, notesOpen,
  annotations,
  selection,
  onAnnotationCreated,
  onAnnotationDeleted,
  onClearSelection,
  onOpenNotes,
  annotationMode = "select",
  annotationColor = "#FDE68A",
  annotationStrokeWidth = 2,
  annotationsVisible = true,
  onAnnotationModeChange,
  onAnnotationColorChange,
  onAnnotationStrokeWidthChange,
  onAnnotationsVisibilityChange,
  onDeleteCurrentQuestionAnnotations,
  onUndoAnnotation,
  onRedoAnnotation,
  canUndoAnnotation = false,
  canRedoAnnotation = false,
  showLabel = true,
}: {
  testId: string;
  questionId: string | null;
  listening: boolean;
  exercise: "blanks" | "flip" | null;
  onExercise: (mode: "blanks" | "flip" | null) => void;
  notesOpen: boolean;
  annotations: ReadonlyArray<ToeicTextAnnotation>;
  selection: ToeicTextSelectionDraft | null;
  onAnnotationCreated: (annotation: ToeicTextAnnotation) => void;
  onAnnotationDeleted: (id: string) => void;
  onClearSelection: () => void;
  onOpenNotes?: () => void;
  annotationMode?: ToeicAnnotationTool;
  annotationColor?: string;
  annotationStrokeWidth?: number;
  annotationsVisible?: boolean;
  onAnnotationModeChange?: (mode: ToeicAnnotationTool) => void;
  onAnnotationColorChange?: (color: string) => void;
  onAnnotationStrokeWidthChange?: (width: number) => void;
  onAnnotationsVisibilityChange?: () => void;
  onDeleteCurrentQuestionAnnotations?: () => Promise<void>;
  onUndoAnnotation?: () => Promise<void>;
  onRedoAnnotation?: () => Promise<void>;
  canUndoAnnotation?: boolean;
  canRedoAnnotation?: boolean;
  showLabel?: boolean;
}) {
  const [tool, setToolState] = useState<Tool | null>(null);
  const setTool = (value: Tool | null) => {
    setToolState(value);
    if (value !== 'annotation') onAnnotationModeChange?.('select');
  };
  useEffect(() => () => onAnnotationModeChange?.('select'), [questionId, onAnnotationModeChange]);
  return (
    <section
      className="rounded-xl border border-[#FCE7F3] bg-[#FFF9FB] p-1"
      aria-label="Công cụ học"
    >
      <div className="flex flex-wrap items-center gap-1">
        {showLabel && (
          <span className="mr-1 inline-flex min-h-10 items-center px-2 text-xs font-black text-[#493B42]">
            Công cụ học
          </span>
        )}
        <ToolButton active={tool === "annotation"} label="Annotator" onClick={() => setTool(tool === "annotation" ? null : "annotation")}><Highlighter className="h-4 w-4" /></ToolButton>
        <ToolButton active={notesOpen} label="Ghi chú" onClick={onOpenNotes ?? (() => setTool("notes"))}><PenLine className="h-4 w-4" /></ToolButton>
        {listening && <>
          <ToolButton active={exercise === "blanks"} label="Điền từ" onClick={() => onExercise(exercise === "blanks" ? null : "blanks")}><Type className="h-4 w-4" /></ToolButton>
          <ToolButton active={exercise === "flip"} label="Lật từ" onClick={() => onExercise(exercise === "flip" ? null : "flip")}><RotateCcw className="h-4 w-4" /></ToolButton>
        </>}
      </div>
      {tool && (
        <div
          className={
            tool === "annotation"
              ? ""
              : "mt-3 border-t border-[#FCE7F3] p-2 pt-4"
          }
        >
          {tool === "notes" && (
            <ToeicNotesPanel
              key={`${testId}-${questionId ?? "test"}`}
              testId={testId}
              questionId={questionId}
            />
          )}
          {tool === "annotation" && (
            <ToeicAnnotatorToolbar
              testId={testId}
              annotations={annotations}
              selection={selection}
              mode={annotationMode}
              color={annotationColor}
              strokeWidth={annotationStrokeWidth}
              annotationsVisible={annotationsVisible}
              onCreated={onAnnotationCreated}
              onDeleted={onAnnotationDeleted}
              onClearSelection={onClearSelection}
              onClose={() => { setTool(null); onAnnotationModeChange?.("select"); }}
              onModeChange={(mode) => onAnnotationModeChange?.(mode)}
              onColorChange={(color) => onAnnotationColorChange?.(color)}
              onStrokeWidthChange={(width) => onAnnotationStrokeWidthChange?.(width)}
              onToggleVisibility={() => onAnnotationsVisibilityChange?.()}
              onDeleteCurrentQuestion={() => onDeleteCurrentQuestionAnnotations?.() ?? Promise.resolve()}
              onUndo={onUndoAnnotation}
              onRedo={onRedoAnnotation}
              canUndo={canUndoAnnotation}
              canRedo={canRedoAnnotation}
            />
          )}
        </div>
      )}
    </section>
  );
}
