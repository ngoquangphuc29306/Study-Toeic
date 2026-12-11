'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  EyeOff,
  GitMerge,
  LoaderCircle,
  Pencil,
  RefreshCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  GameContentError,
  listGameModerationQueue,
  moderateGameContent,
  type GameContentKind,
  type GameModerationAction,
  type GameModerationFilterState,
  type GameModerationItem,
} from '../content/contributions';
const PAGE_SIZE = 30;

const STATE_TABS: ReadonlyArray<{ value: GameModerationFilterState; label: string }> = [
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'reported', label: 'Bị báo lỗi' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'rejected', label: 'Đã từ chối' },
  { value: 'hidden', label: 'Đã ẩn' },
];

const KIND_LABELS: Record<GameContentKind, string> = {
  vocabulary: 'Từ vựng',
  grammar: 'Ngữ pháp',
  sentence: 'Xây câu',
  dictation: 'Nghe chép',
};

const KIND_BADGE_STYLES: Record<GameContentKind, string> = {
  vocabulary: 'bg-tint text-accent-text border-line',
  grammar: 'bg-sky-bg text-sky-fg border-sky-fg/30',
  sentence: 'bg-ok-bg text-ok-text border-ok-text/30',
  dictation: 'bg-violet-bg text-violet-fg border-violet-fg/30',
};

function PayloadPreview({ item }: { item: GameModerationItem }) {
  const p = item.payload;
  if (item.kind === 'vocabulary') {
    const word = String(p.word ?? '');
    const meaning = String(p.meaning ?? '');
    const pos = String(p.partOfSpeech ?? '');
    const equivalence = typeof p.equivalence === 'string' ? p.equivalence : null;
    const accepted = Array.isArray(p.acceptedAnswers)
      ? p.acceptedAnswers.filter((v): v is string => typeof v === 'string')
      : [];

    return (
      <div className="space-y-1.5 text-sm">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-base font-extrabold text-ink">{word}</span>
          {pos && (
            <span className="rounded-md bg-tint px-1.5 py-0.5 text-xs font-bold italic text-accent-text">
              {pos}
            </span>
          )}
          {equivalence && (
            <span className="rounded-md bg-no-bg px-1.5 py-0.5 text-[11px] font-bold text-no-text">
              Nhóm nghĩa: {equivalence}
            </span>
          )}
        </div>
        <p className="font-medium text-ink-2">{meaning}</p>
        {accepted.length > 0 && (
          <p className="text-xs text-ink-2">
            Biến thể chấp nhận: <span className="font-semibold">{accepted.join(', ')}</span>
          </p>
        )}
      </div>
    );
  }

  if (item.kind === 'grammar') {
    const options = Array.isArray(p.options) ? p.options : [];
    const answerIdx = typeof p.answer === 'number' ? p.answer : -1;
    return (
      <div className="space-y-2 text-sm">
        <p className="font-bold text-ink">{String(p.stem ?? '')}</p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {options.map((opt, idx) => (
            <div
              key={idx}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                idx === answerIdx
                  ? 'border-ok-text/30 bg-ok-bg text-ok-text'
                  : 'border-line bg-canvas-2 text-ink-2'
              }`}
            >
              ({String.fromCharCode(65 + idx)}) {String(opt)}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (item.kind === 'sentence') {
    const chunks = Array.isArray(p.chunks) ? p.chunks : [];
    return (
      <div className="space-y-1.5 text-sm">
        {typeof p.text === 'string' && <p className="font-bold text-ink">{p.text}</p>}
        {chunks.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {chunks.map((chunk, idx) => (
              <span
                key={idx}
                className="rounded-lg border border-ok-text/30 bg-ok-bg px-2 py-0.5 text-xs font-bold text-ok-text"
              >
                {String(chunk)}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1 text-sm">
      <p className="font-bold text-ink">{String(p.transcript ?? '')}</p>
      <p className="text-xs text-ink-2">
        Audio: <span className="font-mono">{String(p.audioPath ?? '—')}</span>
        {typeof p.start === 'number' && typeof p.end === 'number' && (
          <span> · Mốc {p.start}s – {p.end}s</span>
        )}
      </p>
    </div>
  );
}

export function GameModerationPage() {
  const [filterState, setFilterState] = useState<GameModerationFilterState>('pending');
  const [filterKind, setFilterKind] = useState<'all' | GameContentKind>('all');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<GameModerationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  // Inline editor & merge state
  const [editingItem, setEditingItem] = useState<GameModerationItem | null>(null);
  const [editWord, setEditWord] = useState('');
  const [editMeaning, setEditMeaning] = useState('');
  const [editPos, setEditPos] = useState('');
  const [editAccepted, setEditAccepted] = useState('');
  const [editEquivalence, setEditEquivalence] = useState('');
  const [editRawJson, setEditRawJson] = useState('');

  const [mergingItem, setMergingItem] = useState<GameModerationItem | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await listGameModerationQueue({
        state: filterState,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setItems(data);
    } catch (cause) {
      if (cause instanceof GameContentError && cause.code === 'FORBIDDEN') {
        setForbidden(true);
      } else {
        setError(
          cause instanceof Error ? cause.message : 'Không thể tải hàng chờ kiểm duyệt.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, [filterState, page]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadQueue();
    });
    return () => {
      active = false;
    };
  }, [loadQueue]);

  const visibleItems = useMemo(
    () =>
      filterKind === 'all' ? items : items.filter((item) => item.kind === filterKind),
    [filterKind, items],
  );

  const openEditor = (item: GameModerationItem) => {
    setMergingItem(null);
    setEditingItem(item);
    setError(null);
    if (item.kind === 'vocabulary') {
      setEditWord(String(item.payload.word ?? ''));
      setEditMeaning(String(item.payload.meaning ?? ''));
      setEditPos(String(item.payload.partOfSpeech ?? ''));
      setEditAccepted(
        Array.isArray(item.payload.acceptedAnswers)
          ? item.payload.acceptedAnswers.join(', ')
          : '',
      );
      setEditEquivalence(
        typeof item.payload.equivalence === 'string' ? item.payload.equivalence : '',
      );
    } else {
      setEditRawJson(JSON.stringify(item.payload, null, 2));
    }
  };

  const runAction = async (
    item: GameModerationItem,
    action: GameModerationAction,
    options?: { payload?: Record<string, unknown> | null; targetId?: string | null },
  ) => {
    setBusyItemId(item.itemId);
    setError(null);
    setNotice(null);
    try {
      await moderateGameContent({
        itemId: item.itemId,
        version: item.version,
        action,
        payload: options?.payload ?? null,
        targetId: options?.targetId ?? null,
      });
      setEditingItem(null);
      setMergingItem(null);
      setMergeTargetId('');
      const label =
        action === 'approve'
          ? 'Đã duyệt mục'
          : action === 'edit'
            ? 'Đã cập nhật & duyệt mục'
            : action === 'merge'
              ? 'Đã gộp mục thành công'
              : action === 'hide'
                ? 'Đã ẩn mục khỏi kho Game'
                : 'Đã từ chối mục';
      setNotice(label);
      await loadQueue();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Thao tác kiểm duyệt thất bại.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    if (editingItem.kind === 'vocabulary') {
      const payload: Record<string, unknown> = {
        word: editWord.trim(),
        meaning: editMeaning.trim(),
        partOfSpeech: editPos.trim(),
      };
      const variants = editAccepted
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      if (variants.length > 0) payload.acceptedAnswers = variants;
      if (editEquivalence.trim()) payload.equivalence = editEquivalence.trim();
      await runAction(editingItem, 'edit', { payload });
      return;
    }

    try {
      const parsed = JSON.parse(editRawJson) as Record<string, unknown>;
      await runAction(editingItem, 'edit', { payload: parsed });
    } catch {
      setError('JSON nội dung không hợp lệ. Vui lòng kiểm tra cú pháp trước khi lưu.');
    }
  };

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 sm:px-6 lg:px-8" id="main-content">
      <div className="mx-auto max-w-[1760px] space-y-5">
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-5 shadow-[0_6px_20px_rgba(236,72,153,0.08)]">
          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-canvas-2 text-accent-text transition hover:bg-tint"
              aria-label="Quay lại ứng dụng"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-accent-text">
                EasyTOEIC · Quản trị kho Game
              </p>
              <h1 className="text-xl font-black text-ink sm:text-2xl">
                Kiểm duyệt kho nội dung Game
              </h1>
            </div>
          </div>
          {!forbidden && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadQueue()}
              className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-line bg-canvas-2 px-4 text-xs font-extrabold text-accent-text transition hover:bg-tint disabled:opacity-50"
            >
              <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Làm mới
            </button>
          )}
        </header>

        {forbidden ? (
          <section
            role="alert"
            className="rounded-3xl border border-rose-fg/30 bg-surface p-8 text-center shadow-xs"
          >
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-fg" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-extrabold text-ink">
              Bạn chưa có quyền kiểm duyệt kho Game
            </h2>
            <p className="mt-1.5 text-sm text-ink-2">
              Trang này chỉ dành cho tài khoản quản trị viên được cấp quyền{' '}
              <code className="rounded bg-tint px-1.5 py-0.5 text-xs font-bold text-accent-text">
                game_moderator
              </code>
              .
            </p>
            <Link
              href="/app"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-2xl bg-accent px-5 text-sm font-bold text-on-accent shadow-xs hover:bg-accent"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Quay lại EasyTOEIC
            </Link>
          </section>
        ) : (
          <>
            {/* State Tabs & Kind Filters */}
            <div className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-[0_4px_14px_rgba(236,72,153,0.05)]">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Trạng thái kiểm duyệt">
                {STATE_TABS.map((tab) => {
                  const active = filterState === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setFilterState(tab.value);
                        setPage(0);
                        setEditingItem(null);
                        setMergingItem(null);
                      }}
                      className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                        active
                          ? 'bg-accent text-on-accent shadow-xs'
                          : 'border border-line bg-canvas-2 text-ink-2 hover:bg-tint hover:text-accent-text'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                <span className="mr-1 text-xs font-bold text-ink-2">Loại mục:</span>
                {(['all', 'vocabulary', 'grammar', 'sentence', 'dictation'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={filterKind === kind}
                    onClick={() => setFilterKind(kind)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      filterKind === kind
                        ? 'bg-tint text-accent-text'
                        : 'text-ink-2 hover:bg-canvas-2'
                    }`}
                  >
                    {kind === 'all' ? 'Tất cả' : KIND_LABELS[kind]}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-2xl border border-rose-fg/30 bg-rose-bg px-4 py-3 text-xs font-bold text-rose-fg"
              >
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {error}
                </span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  aria-label="Đóng thông báo lỗi"
                  className="rounded-lg p-1 hover:bg-rose-bg"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-2xl border border-ok-text/30 bg-ok-bg px-4 py-2.5 text-xs font-bold text-ok-text"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-ok-text" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            {loading ? (
              <div className="flex min-h-52 items-center justify-center gap-2 rounded-3xl border border-line bg-surface text-sm text-ink-2" role="status">
                <LoaderCircle className="h-5 w-5 animate-spin text-accent-text" aria-hidden="true" />
                Đang tải hàng chờ kiểm duyệt…
              </div>
            ) : visibleItems.length === 0 ? (
              <section className="rounded-3xl border border-dashed border-line bg-surface p-10 text-center">
                <ShieldCheck className="mx-auto h-10 w-10 text-ok-text" aria-hidden="true" />
                <h2 className="mt-3 text-base font-extrabold text-ink">
                  Không có mục nào trong danh sách này
                </h2>
                <p className="mt-1 text-xs text-ink-2">
                  Thử chuyển sang trạng thái hoặc loại mục khác để kiểm tra tiếp.
                </p>
              </section>
            ) : (
              <div className="space-y-3">
                {visibleItems.map((item) => {
                  const isBusy = busyItemId === item.itemId;
                  const isEditing = editingItem?.itemId === item.itemId;
                  const isMerging = mergingItem?.itemId === item.itemId;
                  return (
                    <article
                      key={item.itemId}
                      className="rounded-3xl border border-line bg-surface p-4 shadow-[0_4px_14px_rgba(236,72,153,0.05)] sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${KIND_BADGE_STYLES[item.kind]}`}
                          >
                            {KIND_LABELS[item.kind]}
                          </span>
                          <span className="rounded-md bg-canvas-2 px-2 py-0.5 font-mono text-[11px] font-bold text-ink-2">
                            v{item.version}
                          </span>
                          <span className="text-xs font-bold text-ink-2 tabular-nums">
                            {item.sourceCount} nguồn
                          </span>
                          <span className="hidden font-mono text-[10px] text-ink-3 sm:inline">
                            {item.itemId}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runAction(item, 'approve')}
                            className="inline-flex min-h-8 items-center gap-1 rounded-xl bg-ok-text px-3 text-xs font-extrabold text-on-accent transition hover:bg-ok-text/90 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Duyệt
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              isEditing ? setEditingItem(null) : openEditor(item)
                            }
                            className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-line bg-canvas-2 px-3 text-xs font-bold text-accent-text transition hover:bg-tint disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Sửa
                          </button>
                          {item.kind === 'vocabulary' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingItem(null);
                                setMergingItem(isMerging ? null : item);
                                setMergeTargetId('');
                              }}
                              className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-no-text/30 bg-no-bg px-3 text-xs font-bold text-no-text transition disabled:opacity-50"
                            >
                              <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                              Gộp
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runAction(item, 'reject')}
                            className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-rose-fg/30 bg-rose-bg px-3 text-xs font-bold text-rose-fg transition disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            Từ chối
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runAction(item, 'hide')}
                            className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-line bg-canvas-2 px-3 text-xs font-bold text-ink-2 transition hover:bg-tint disabled:opacity-50"
                          >
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            Ẩn
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <PayloadPreview item={item} />
                      </div>

                      {item.reports.length > 0 && (
                        <div className="mt-3 rounded-2xl border border-rose-fg/30 bg-rose-bg/70 p-3 text-xs text-rose-fg">
                          <p className="font-extrabold">
                            Báo lỗi từ người học ({item.reports.length}):
                          </p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            {item.reports.map((reason, idx) => (
                              <li key={idx}>{reason}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Inline Editor */}
                      {isEditing && (
                        <div className="mt-4 space-y-3 rounded-2xl border border-line bg-canvas-2 p-4">
                          <p className="text-xs font-extrabold text-accent-text">
                            Chỉnh sửa bản công khai & Duyệt
                          </p>
                          {item.kind === 'vocabulary' ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                              <label className="block text-xs font-bold text-ink">
                                Từ tiếng Anh
                                <input
                                  type="text"
                                  value={editWord}
                                  onChange={(e) => setEditWord(e.target.value)}
                                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink"
                                />
                              </label>
                              <label className="block text-xs font-bold text-ink">
                                Loại từ
                                <input
                                  type="text"
                                  value={editPos}
                                  onChange={(e) => setEditPos(e.target.value)}
                                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink"
                                />
                              </label>
                              <label className="block text-xs font-bold text-ink sm:col-span-2">
                                Nghĩa tiếng Việt
                                <input
                                  type="text"
                                  value={editMeaning}
                                  onChange={(e) => setEditMeaning(e.target.value)}
                                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink"
                                />
                              </label>
                              <label className="block text-xs font-bold text-ink">
                                Biến thể chấp nhận (phân tách dấu phẩy)
                                <input
                                  type="text"
                                  value={editAccepted}
                                  onChange={(e) => setEditAccepted(e.target.value)}
                                  placeholder="bill, invoice"
                                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink"
                                />
                              </label>
                              <label className="block text-xs font-bold text-ink">
                                Nhóm nghĩa tương đương (tùy chọn)
                                <input
                                  type="text"
                                  value={editEquivalence}
                                  onChange={(e) => setEditEquivalence(e.target.value)}
                                  placeholder="hoa don"
                                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink"
                                />
                              </label>
                            </div>
                          ) : (
                            <textarea
                              rows={6}
                              value={editRawJson}
                              onChange={(e) => setEditRawJson(e.target.value)}
                              className="w-full rounded-xl border border-line bg-surface p-3 font-mono text-xs text-ink"
                            />
                          )}
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingItem(null)}
                              className="min-h-8 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-ink-2"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSaveEdit()}
                              className="min-h-8 rounded-xl bg-accent px-4 text-xs font-extrabold text-on-accent hover:bg-accent-hover disabled:opacity-50"
                            >
                              Lưu & Duyệt
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Merge */}
                      {isMerging && (
                        <div className="mt-4 flex flex-wrap items-end gap-2 rounded-2xl border border-no-text/30 bg-no-bg/60 p-4">
                          <label className="min-w-0 flex-1 text-xs font-bold text-no-text">
                            Mã UUID mục từ vựng đã duyệt muốn gộp vào:
                            <input
                              type="text"
                              value={mergeTargetId}
                              onChange={(e) => setMergeTargetId(e.target.value)}
                              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                              className="mt-1 w-full rounded-xl border border-no-text/30 bg-surface px-3 py-2 font-mono text-xs text-ink"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setMergingItem(null)}
                            className="min-h-9 rounded-xl border border-no-text/30 bg-surface px-3 text-xs font-bold text-no-text"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || !mergeTargetId.trim()}
                            onClick={() =>
                              void runAction(item, 'merge', { targetId: mergeTargetId.trim() })
                            }
                            className="min-h-9 rounded-xl bg-no-text px-4 text-xs font-extrabold text-on-accent hover:bg-no-text/90 disabled:opacity-50"
                          >
                            Xác nhận gộp
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}

                {(page > 0 || items.length === PAGE_SIZE) && (
                  <div className="flex items-center justify-end gap-2 pt-2">
                    {page > 0 && (
                      <button
                        type="button"
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                        className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-accent-text hover:bg-tint"
                      >
                        Trang trước
                      </button>
                    )}
                    {items.length === PAGE_SIZE && (
                      <button
                        type="button"
                        onClick={() => setPage((p) => p + 1)}
                        className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-accent-text hover:bg-tint"
                      >
                        Trang sau
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
