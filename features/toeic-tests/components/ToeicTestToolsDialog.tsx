'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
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
const titles = { delete: 'Xóa lịch sử luyện tập', history: 'Lịch sử làm đề', wrong: 'Làm lại câu sai', notes: 'Ghi chú của đề', vocabulary: 'Từ vựng đã lưu từ đề' };

export function ToeicTestToolsDialog({ testId, name, action, onClose, onDeleted }: {
  testId: string; name: string; action: ToeicCardAction; onClose: () => void; onDeleted: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [history, setHistory] = useState<ReadonlyArray<ToeicAttemptHistoryItem>>([]);
  const [notes, setNotes] = useState<ReadonlyArray<ToeicNote>>([]);
  const [words, setWords] = useState<ToeicLearningVocabularyItem[]>([]);
  const [wordToSave, setWordToSave] = useState<ToeicLearningVocabularyItem | null>(null);
  const [busy, setBusy] = useState(action !== 'delete');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (action === 'delete') return;
      setBusy(true); setError(null);
      try {
        if (action === 'notes') {
          const values = await listToeicNotes(testId);
          if (active) setNotes(values);
        } else if (action === 'vocabulary') {
          const values = await listSavedToeicVocabulary(testId);
          if (active) setWords([...values]);
        } else {
          const page = await listToeicAttemptHistory({ testId, status: action === 'wrong' ? 'submitted' : null, limit: 20, offset });
          if (!active) return;
          setHistory(page.items); setTotal(page.total);

        }
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : 'Không thể tải dữ liệu.'); }
      finally { if (active) setBusy(false); }
    };
    void load();
    return () => { active = false; };
  }, [action, testId, offset]);
  const visibleHistory = history.filter(item => action !== 'wrong' || (item.answeredQuestions ?? 0) > (item.correctQuestions ?? 0));
  const remove = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const { error } = await createClient().rpc('delete_toeic_attempt_history', { p_test_id: testId });
      if (error) throw new Error('Không thể xóa lịch sử. Hãy thử lại.');
      onDeleted(); onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể xóa lịch sử.'); setBusy(false); }
  };
  return <dialog ref={dialogRef} aria-label={titles[action]} onCancel={event => { event.preventDefault(); if (wordToSave) setWordToSave(null); else if (action !== 'delete' || !busy) onClose(); }} className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-slate-900/40 p-4 backdrop-blur-sm">
    <section className="w-full max-w-2xl overflow-hidden rounded-2xl border border-pink-200 bg-white shadow-xl">
      <header className="flex items-center justify-between border-b border-pink-100 p-5"><div><h2 className="font-bold text-slate-900">{titles[action]}</h2><p className="text-sm text-slate-500">{name}</p></div><button type="button" onClick={onClose} disabled={action === 'delete' && busy} aria-label="Đóng" className="rounded-lg p-2 text-pink-600"><X className="h-5 w-5" /></button></header>
      <div className="max-h-[70dvh] space-y-3 overflow-y-auto p-5">
        {busy && <p role="status">Đang xử lý…</p>}
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        {action === 'delete' && <><p>Xóa vĩnh viễn lịch sử luyện tập đã kết thúc của bạn trong đề này? Lịch sử thi thử, phiên đang làm, ghi chú và từ vựng được giữ nguyên.</p><div className="flex justify-end gap-3"><button type="button" disabled={busy} onClick={onClose} className="rounded-xl border px-4 py-2">Hủy</button><button type="button" disabled={busy} onClick={() => void remove()} className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white">Xóa lịch sử luyện tập</button></div></>}
        {!busy && !error && (action === 'history' || action === 'wrong') && (visibleHistory.length ? visibleHistory.map(item => <article key={item.attemptId} className="space-y-2 rounded-xl border border-pink-100 p-3"><p className="font-semibold">{item.mode === 'exam' ? 'Thi thử' : 'Luyện tập'} · {new Date(item.startedAt).toLocaleString('vi-VN')}</p><p>{item.status === 'submitted' ? `${item.correctQuestions}/${item.totalQuestions} câu đúng` : item.status === 'abandoned' ? 'Đã bỏ bài' : 'Hết giờ'}</p>{item.status === 'submitted' && <div className="flex flex-wrap items-center gap-3"><Link className="text-pink-700 underline" href={`/app/tests/attempts/${item.attemptId}/review`}>Xem lại</Link>{(item.answeredQuestions ?? 0) > (item.correctQuestions ?? 0) && <ToeicWrongQuestionRetryButton sourceAttemptId={item.attemptId} />}</div>}</article>) : <p>Chưa có bài làm phù hợp.</p>)}
        {(action === 'history' || action === 'wrong') && total > 20 && <nav aria-label="Trang lịch sử" className="flex items-center justify-between"><button type="button" disabled={busy || offset === 0} onClick={() => setOffset(value => Math.max(0,value-20))} className="rounded-lg border px-3 py-2 disabled:opacity-40">Trang trước</button><span>{Math.floor(offset/20)+1}/{Math.ceil(total/20)}</span><button type="button" disabled={busy || offset+20 >= total} onClick={() => setOffset(value => value+20)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Trang sau</button></nav>}
        {!busy && action === 'notes'  && (notes.length ? notes.map(note => <article key={note.id} className="whitespace-pre-wrap rounded-xl border border-pink-100 p-3"><p className="mb-2 text-xs font-bold text-pink-700">{note.questionId ? 'Ghi chú câu hỏi' : 'Ghi chú cả đề'}</p>{getToeicRichNotePlainText(parseStoredToeicNoteContent(note.content))}</article>) : <p>Chưa có ghi chú trong đề này.</p>)}
        {!busy && action === 'vocabulary' && (words.length ? words.map(word => (
          <article key={word.word} className="flex items-center justify-between gap-3 rounded-xl border border-pink-100 p-3">
            <div>
              <strong>{word.word}</strong>
              <p className="text-sm text-slate-600">{word.meaningVi}</p>
            </div>
            <button type="button" onClick={() => setWordToSave(word)} className="rounded-lg bg-pink-50 px-3 py-2 text-sm font-bold text-pink-700">Lưu từ</button>
          </article>
        )) : <p>Chưa lưu từ nào từ đề này. Dùng Tra từ hoặc Lưu từ trong phòng luyện để thêm từ.</p>)}
      </div>
    </section>
    <ToeicVocabularySaveDialog testId={testId} open={Boolean(wordToSave)} item={wordToSave} onClose={() => setWordToSave(null)} />
  </dialog>;
}
