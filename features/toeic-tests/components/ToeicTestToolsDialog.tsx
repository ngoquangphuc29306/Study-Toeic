'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  Eye,
  FileText,
  GraduationCap,
  History,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { listToeicAttemptHistory } from '../services/toeicHistoryService';
import { listToeicNotes } from '../services/toeicToolService';
import { listSavedToeicVocabulary } from '../services/toeicVocabularyAdapter';
import { getToeicRichNotePlainText, parseStoredToeicNoteContent } from '../services/toeicRichNote';
import { ToeicWrongQuestionRetryButton } from './ToeicWrongQuestionRetryButton';
import { ToeicVocabularySaveDialog } from './ToeicVocabularySaveDialog';
import type { ToeicAttemptHistoryItem } from '../historyContracts';
import type { ToeicNote } from '../toolContracts';
import type { ToeicLearningVocabularyItem } from '../learningContracts';

export type ToeicCardAction = 'delete' | 'history' | 'wrong' | 'notes' | 'vocabulary';

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDurationMinutes(startedAt: string, submittedAt: string | null): string {
  if (!submittedAt) return '0 phút';
  const diffMs = Math.max(0, new Date(submittedAt).getTime() - new Date(startedAt).getTime());
  return `${Math.round(diffMs / 60000)} phút`;
}

export function ToeicTestToolsDialog({
  testId,
  name,
  year,
  action,
  onClose,
  onDeleted,
  onOpenVocabTopic,
}: {
  testId: string;
  name: string;
  year?: number;
  action: ToeicCardAction;
  onClose: () => void;
  onDeleted: () => void;
  onOpenVocabTopic?: (target: { year: number; testName: string }) => void;
}) {
  const router = useRouter();
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [history, setHistory] = useState<ReadonlyArray<ToeicAttemptHistoryItem>>([]);
  const [notes, setNotes] = useState<ReadonlyArray<ToeicNote>>([]);
  const [words, setWords] = useState<ToeicLearningVocabularyItem[]>([]);
  const [wordToSave, setWordToSave] = useState<ToeicLearningVocabularyItem | null>(null);
  const [busy, setBusy] = useState(action !== 'delete');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (wordToSave) {
        setWordToSave(null);
      } else if (action !== 'delete' || !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [action, busy, onClose, wordToSave]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (action === 'delete') return;
      setBusy(true);
      setError(null);
      try {
        if (action === 'notes') {
          const values = await listToeicNotes(testId);
          if (active) setNotes(values);
        } else if (action === 'vocabulary') {
          const values = await listSavedToeicVocabulary(testId);
          if (active) setWords([...values]);
        } else {
          const page = await listToeicAttemptHistory({
            testId,
            status: action === 'wrong' ? 'submitted' : null,
            limit: 20,
            offset,
          });
          if (!active) return;
          setHistory(page.items);
          setTotal(page.total);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Không thể tải dữ liệu.');
      } finally {
        if (active) setBusy(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [action, testId, offset]);

  const visibleHistory = history.filter(
    (item) => action !== 'wrong' || (item.answeredQuestions ?? 0) > (item.correctQuestions ?? 0),
  );

  const removeHistory = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { error: rpcError } = await createClient().rpc('delete_toeic_attempt_history', {
        p_test_id: testId,
      });
      if (rpcError) throw new Error('Không thể xóa lịch sử. Hãy thử lại.');
      onDeleted();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể xóa lịch sử.');
      setBusy(false);
    }
  };

  const removeSavedWord = async (word: string) => {
    try {
      await createClient()
        .from('toeic_saved_vocabulary')
        .delete()
        .eq('test_id', testId)
        .eq('word', word.trim().toLowerCase());
      setWords((current) => current.filter((item) => item.word !== word));
      onDeleted();
    } catch {
      setError('Không thể xóa từ vựng lúc này.');
    }
  };

  const handleStudyNow = () => {
    onClose();
    if (onOpenVocabTopic && year !== undefined) {
      onOpenVocabTopic({ year, testName: name });
      return;
    }
    const params = new URLSearchParams({ tab: 'vocab-manager', focusTopic: name });
    if (year !== undefined) params.set('focusCollection', String(year));
    router.push(`/app?${params.toString()}`);
  };

  // Delete confirmation stays as a clean centered modal
  if (action === 'delete') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
        onMouseDown={() => {
          if (!busy) onClose();
        }}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Xóa lịch sử luyện tập"
          className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-bg text-rose-fg">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-ink">Xóa lịch sử luyện tập</h2>
                <p className="text-xs font-medium text-ink-2">{name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Đóng"
              className="rounded-lg p-1.5 text-ink-3 hover:bg-tint hover:text-accent-text"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-4 text-sm leading-6 text-ink-2">
            Xóa vĩnh viễn lịch sử luyện tập đã kết thúc của bạn trong đề này? Lịch sử thi thử, phiên đang làm, ghi chú và từ vựng vẫn được giữ nguyên.
          </p>
          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-rose-bg px-3 py-2 text-xs font-semibold text-rose-fg">
              {error}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="min-h-10 rounded-xl border border-line px-4 text-sm font-bold text-ink-2 hover:bg-canvas-2"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void removeHistory()}
              className="min-h-10 rounded-xl bg-rose-fg px-4 text-sm font-bold text-on-accent shadow-sm hover:bg-rose-fg/90 disabled:opacity-60"
            >
              {busy ? 'Đang xóa…' : 'Xóa lịch sử luyện tập'}
            </button>
          </div>
        </section>
      </div>
    );
  }

  const isRightDrawer = action === 'vocabulary';

  return (
    <div
      className="fixed inset-0 z-50 flex bg-slate-900/40 backdrop-blur-[1px]"
      onMouseDown={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={
          action === 'notes'
            ? 'Ghi chú'
            : action === 'vocabulary'
              ? 'Từ vựng của đề'
              : action === 'wrong'
                ? 'Làm lại câu sai'
                : 'Lịch sử làm đề'
        }
        onMouseDown={(event) => event.stopPropagation()}
        className={`fixed inset-y-0 z-50 flex flex-col bg-surface shadow-2xl ${
          isRightDrawer
            ? 'right-0 w-[min(420px,100vw)] border-l border-line'
            : 'left-0 w-[min(390px,100vw)] border-r border-line'
        }`}
      >
        {/* Header tailored to each drawer type */}
        {action === 'notes' ? (
          <header className="flex items-center justify-between border-b border-no-text/30 bg-no-bg px-5 py-4">
            <div className="flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-no-text" aria-hidden="true" />
              <div>
                <h2 className="text-base font-extrabold text-no-text">Ghi chú</h2>
                <p className="text-[11px] font-medium text-no-text/80">{name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink-2 hover:bg-canvas-2"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>
        ) : action === 'vocabulary' ? (
          <header className="flex items-start justify-between border-b border-line bg-surface px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-sky-fg" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-sky-fg">Từ vựng của đề</h2>
              </div>
              <p className="mt-1 text-xs font-medium text-ink-2">
                {busy ? 'Đang tải…' : `${words.length} từ trong đề · ${name}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-sky-fg/30 bg-surface text-sky-fg hover:bg-sky-bg"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>
        ) : (
          <header className="flex items-center justify-between border-b border-line bg-surface px-5 py-4">
            <div className="flex items-center gap-2.5">
              {action === 'wrong' ? (
                <RotateCcw className="h-5 w-5 text-rose-fg" aria-hidden="true" />
              ) : (
                <History className="h-5 w-5 text-sky-fg" aria-hidden="true" />
              )}
              <div>
                <h2 className="text-base font-extrabold text-sky-fg">
                  {action === 'wrong' ? 'Làm lại câu sai' : 'Lịch sử làm đề'}
                </h2>
                <p className="text-[11px] font-medium text-ink-2">{name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 hover:bg-tint hover:text-ink-2"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto bg-canvas-2 p-4">
          {busy && (
            <div className="space-y-3" role="status">
              <div className="h-24 animate-pulse rounded-2xl bg-tint-2/70" />
              <div className="h-24 animate-pulse rounded-2xl bg-tint-2/70" />
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-rose-fg/30 bg-rose-bg p-3 text-xs font-semibold text-rose-fg">
              {error}
            </p>
          )}

          {/* History & Wrong Retry Cards (Ảnh 4) */}
          {!busy && !error && (action === 'history' || action === 'wrong') && (
            <div className="space-y-3">
              {visibleHistory.length > 0 ? (
                visibleHistory.map((item) => {
                  const correct = item.correctQuestions ?? 0;
                  const wrong = Math.max(0, (item.answeredQuestions ?? 0) - correct);
                  const partsLabel = item.selectedParts.map((p) => `P${p}`).join(', ');
                  return (
                    <article
                      key={item.attemptId}
                      className="rounded-2xl border border-line/90 bg-surface p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                              item.mode === 'exam'
                                ? 'bg-sky-bg text-sky-fg'
                                : 'bg-ok-bg text-ok-text'
                            }`}
                          >
                            {item.mode === 'exam' ? 'Thi thử' : 'Luyện tập'}
                          </span>
                          <span className="text-[11px] font-semibold text-ink-2">
                            {partsLabel}
                          </span>
                        </div>
                        <div className="shrink-0 text-right">
                          {item.status === 'submitted' ? (
                            <>
                              <p className="text-xs font-extrabold text-ok-text tabular-nums">
                                {correct} câu đúng
                              </p>
                              {wrong > 0 && (
                                <p className="text-[11px] font-bold text-rose-fg tabular-nums">
                                  {wrong} câu sai
                                </p>
                              )}
                            </>
                          ) : (
                            <span className="text-[11px] font-bold text-no-text">
                              {item.status === 'abandoned' ? 'Đã bỏ bài' : 'Hết giờ'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-ink-2">
                        <Calendar className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
                        <span>{formatShortDate(item.startedAt)}</span>
                        <span>•</span>
                        <span>{formatDurationMinutes(item.startedAt, item.submittedAt)}</span>
                      </div>

                      {item.status === 'submitted' && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Link
                            href={`/app/tests/attempts/${item.attemptId}/review`}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-xs font-bold text-ink-2 transition hover:bg-canvas-2"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Xem lại
                          </Link>
                          {wrong > 0 ? (
                            <ToeicWrongQuestionRetryButton
                              sourceAttemptId={item.attemptId}
                              testId={testId}
                              label={`Làm lại sai (${wrong})`}
                              className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-fg/30 bg-rose-bg/40 px-2.5 text-xs font-bold text-rose-fg transition hover:bg-rose-bg"
                            />
                          ) : (
                            <span className="inline-flex min-h-9 items-center justify-center rounded-xl border border-ok-text/30 bg-ok-bg/50 text-xs font-bold text-ok-text">
                              Không có câu sai
                            </span>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <History className="h-10 w-10 text-ink-3" aria-hidden="true" />
                  <p className="mt-3 max-w-[260px] text-sm leading-6 text-ink-2">
                    {action === 'wrong'
                      ? 'Bạn chưa có câu sai nào cần làm lại trong đề này.'
                      : 'Bạn chưa có lịch sử làm bài cho đề này.'}
                  </p>
                </div>
              )}

              {total > 20 && (
                <nav aria-label="Trang lịch sử" className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={busy || offset === 0}
                    onClick={() => setOffset((value) => Math.max(0, value - 20))}
                    className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink-2 disabled:opacity-40"
                  >
                    Trang trước
                  </button>
                  <span className="text-xs font-bold text-ink-2">
                    {Math.floor(offset / 20) + 1}/{Math.ceil(total / 20)}
                  </span>
                  <button
                    type="button"
                    disabled={busy || offset + 20 >= total}
                    onClick={() => setOffset((value) => value + 20)}
                    className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink-2 disabled:opacity-40"
                  >
                    Trang sau
                  </button>
                </nav>
              )}
            </div>
          )}

          {/* Notes Drawer Body (Ảnh 5) */}
          {!busy && !error && action === 'notes' && (
            notes.length > 0 ? (
              <div className="space-y-3">
                {notes.map((note) => (
                  <article
                    key={note.id}
                    className="rounded-2xl border border-no-text/70 bg-surface p-3.5 shadow-xs"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="rounded-md bg-no-bg px-2 py-0.5 text-[11px] font-extrabold text-no-text">
                        {note.questionId ? 'Ghi chú câu hỏi' : 'Ghi chú cả đề'}
                      </span>
                      <span className="text-[11px] text-ink-3">
                        {formatShortDate(note.updatedAt)}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-ink-2">
                      {getToeicRichNotePlainText(parseStoredToeicNoteContent(note.content))}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <FileText className="h-10 w-10 text-ink-3" aria-hidden="true" />
                <p className="mt-3 max-w-[270px] text-sm leading-6 text-ink-2">
                  Bạn chưa có ghi chú nào cho đề này. Ghi chú sẽ xuất hiện khi bạn thêm trong quá trình luyện tập.
                </p>
              </div>
            )
          )}

          {/* Vocabulary Drawer Body (Ảnh 6) */}
          {!busy && !error && action === 'vocabulary' && (
            words.length > 0 ? (
              <div className="space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-fg">
                  {name} · {words.length} từ
                </p>
                {words.map((word) => (
                  <article
                    key={word.word}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-line/80 bg-surface p-3.5 shadow-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <strong className="text-sm font-extrabold text-ink">
                          {word.word}
                        </strong>
                        {word.partOfSpeech && (
                          <span className="text-xs font-medium text-ink-3">
                            ({word.partOfSpeech})
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-5 text-ink-2">{word.meaningVi}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setWordToSave(word)}
                        aria-label={`Chỉnh sửa hoặc lưu từ ${word.word}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 hover:bg-sky-bg hover:text-sky-fg"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeSavedWord(word.word)}
                        aria-label={`Xóa từ ${word.word}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 hover:bg-rose-bg hover:text-rose-fg"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <BookOpen className="h-10 w-10 text-ink-3" aria-hidden="true" />
                <p className="mt-3 max-w-[270px] text-sm leading-6 text-ink-2">
                  Chưa lưu từ vựng nào từ đề này. Dùng tính năng Tra từ hoặc Lưu từ khi làm bài để thêm vào đây.
                </p>
              </div>
            )
          )}
        </div>

        {/* Sticky Footer CTA for Vocabulary Drawer (Ảnh 6) */}
        {action === 'vocabulary' && (
          <footer className="border-t border-line bg-surface p-4">
            <button
              type="button"
              onClick={handleStudyNow}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-fg"
            >
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Học ngay
            </button>
          </footer>
        )}
      </aside>

      <ToeicVocabularySaveDialog
        testId={testId}
        open={Boolean(wordToSave)}
        item={wordToSave}
        onClose={() => setWordToSave(null)}
      />
    </div>
  );
}
