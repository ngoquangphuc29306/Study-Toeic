'use client';

import { useEffect, useRef } from 'react';

interface ToeicAbandonDialogProps {
  open: boolean;
  busy?: boolean;
  intent?: 'abandon' | 'exit';
  errorMessage?: string | null;
  isExam?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ToeicAbandonDialog({ open, busy = false, intent = 'abandon', errorMessage, isExam = false, onCancel, onConfirm }: ToeicAbandonDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (busy) {
        if (event.key === 'Escape' || event.key === 'Tab') event.preventDefault();
        return;
      }
      if (event.key === 'Escape') onCancel();
      if (event.key === 'Tab') {
        const first = cancelRef.current;
        const last = confirmRef.current;
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previousFocus.current?.focus();
    };
  }, [busy, onCancel, open]);

  if (!open) return null;
  return (
    <div className="toeic-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#321C2B]/45 p-4" role="presentation">
      <div className="toeic-modal-panel w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby={`${intent}-title`} aria-describedby={`${intent}-description`}>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-text">Thoát phiên luyện đề</p>
        <h2 id={`${intent}-title`} className="mt-2 text-xl font-extrabold text-ink">{intent === 'exit' ? 'Lưu tiến trình và thoát?' : 'Bạn muốn bỏ bài?'}</h2>
        <p id={`${intent}-description`} className="mt-2 text-sm leading-6 text-ink-2">{intent === 'exit'
          ? 'Đáp án sẽ được lưu để bạn tiếp tục bài đang làm khi quay lại.'
          : 'Chỉ chọn “Bỏ bài” nếu bạn muốn đóng phiên này.'}{intent === 'exit' && isExam && ' Thời gian thi vẫn tiếp tục tính khi bạn rời bài.'}</p>
        {errorMessage && <p role="alert" className="mt-3 text-sm text-rose-fg">{errorMessage}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button ref={cancelRef} type="button" onClick={onCancel} disabled={busy} className="min-h-11 rounded-xl border border-line px-4 font-bold text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Ở lại</button>
          <button ref={confirmRef} type="button" onClick={onConfirm} disabled={busy} className="min-h-11 rounded-xl bg-rose-fg px-4 font-bold text-on-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60">{busy ? intent === 'exit' ? 'Đang lưu…' : 'Đang xử lý…' : intent === 'exit' ? 'Lưu tiến trình và thoát' : 'Bỏ bài'}</button>
        </div>
      </div>
    </div>
  );
}
