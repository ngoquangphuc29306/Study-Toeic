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
import { normalizeCollocationLabel, validateCollocationItem } from '../content/collocations';

const COLLOCATION_REASON_LABELS: Record<string, string> = {
  missing_meaning: 'Thiếu nghĩa tiếng Việt cho cụm',
  invalid_blank: 'Cụm không có đúng một chỗ trống',
  invalid_choices: 'Không đủ 4 lựa chọn phân biệt',
  invalid_answer_index: 'Đáp án đúng không hợp lệ',
  ambiguous_distractor: 'Một lựa chọn nhiễu cũng đúng nghĩa với cụm này ở mục khác trong hàng chờ',
};

interface CollocationPayload {
  stem: string;
  meaning: string;
  options: string[];
  answer: number;
}

function readCollocationPayload(payload: Record<string, unknown>): CollocationPayload | null {
  const c = payload.collocation;
  if (!c || typeof c !== 'object') return null;
  const record = c as Record<string, unknown>;
  const stem = typeof record.stem === 'string' ? record.stem : '';
  const meaning = typeof record.meaning === 'string' ? record.meaning : '';
  const options = Array.isArray(record.options)
    ? record.options.filter((v): v is string => typeof v === 'string')
    : [];
  const answer = typeof record.answer === 'number' ? record.answer : -1;
  if (!stem || options.length !== 4 || answer < 0 || answer >= options.length) return null;
  return { stem, meaning, options, answer };
}

/**
 * Cross-references every collocation-bearing item currently loaded in the queue to
 * catch an "ambiguous_distractor" (two valid answers for the same stem+meaning)
 * before a moderator approves one of them. This only sees items on the current
 * page/filter, not the whole approved pool — a best-effort check, not exhaustive.
 */
function useCollocationWarnings(items: GameModerationItem[]) {
  return useMemo(() => {
    const byKey = new Map<string, { itemId: string; answerWord: string }[]>();
    for (const item of items) {
      if (item.kind !== 'vocabulary') continue;
      const c = readCollocationPayload(item.payload);
      if (!c) continue;
      const key = `${normalizeCollocationLabel(c.stem)}|${normalizeCollocationLabel(c.meaning)}`;
      const entry = { itemId: item.itemId, answerWord: c.options[c.answer] ?? '' };
      const bucket = byKey.get(key);
      if (bucket) bucket.push(entry);
      else byKey.set(key, [entry]);
    }

    const warnings = new Map<string, string>();
    for (const item of items) {
      if (item.kind !== 'vocabulary') continue;
      const c = readCollocationPayload(item.payload);
      if (!c) continue;
      const key = `${normalizeCollocationLabel(c.stem)}|${normalizeCollocationLabel(c.meaning)}`;
      const knownValidAnswers = (byKey.get(key) ?? [])
        .filter((entry) => entry.itemId !== item.itemId)
        .map((entry) => entry.answerWord);
      const result = validateCollocationItem({
        stem: c.stem,
        meaning: c.meaning,
        options: c.options,
        answerIndex: c.answer,
        knownValidAnswers,
      });
      if (!result.eligible && result.reason) {
        warnings.set(item.itemId, COLLOCATION_REASON_LABELS[result.reason] ?? result.reason);
      }
    }
    return warnings;
  }, [items]);
}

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
  vocabulary: 'bg-pink-50 text-pink-700 border-pink-200',
  grammar: 'bg-sky-50 text-sky-700 border-sky-200',
  sentence: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  dictation: 'bg-violet-50 text-violet-700 border-violet-200',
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
    const collocation =
      p.collocation && typeof p.collocation === 'object'
        ? (p.collocation as Record<string, unknown>)
        : null;

    return (
      <div className="space-y-1.5 text-sm">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-base font-extrabold text-[#493B42]">{word}</span>
          {pos && (
            <span className="rounded-md bg-[#FFF1F2] px-1.5 py-0.5 text-xs font-bold italic text-[#9D174D]">
              {pos}
            </span>
          )}
          {equivalence && (
            <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
              Nhóm nghĩa: {equivalence}
            </span>
          )}
        </div>
        <p className="font-medium text-[#5E5057]">{meaning}</p>
        {accepted.length > 0 && (
          <p className="text-xs text-[#7A5969]">
            Biến thể chấp nhận: <span className="font-semibold">{accepted.join(', ')}</span>
          </p>
        )}
        {collocation && (
          <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 px-3 py-2 text-xs text-amber-950">
            <p className="font-bold">Collocation: {String(collocation.stem ?? '')}</p>
            <p className="mt-0.5 text-amber-900/80">{String(collocation.meaning ?? '')}</p>
          </div>
        )}
      </div>
    );
  }

  if (item.kind === 'grammar') {
    const options = Array.isArray(p.options) ? p.options : [];
    const answerIdx = typeof p.answer === 'number' ? p.answer : -1;
    return (
      <div className="space-y-2 text-sm">
        <p className="font-bold text-[#493B42]">{String(p.stem ?? '')}</p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {options.map((opt, idx) => (
            <div
              key={idx}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                idx === answerIdx
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-[#FCE7F3] bg-[#FFF9FB] text-[#5E5057]'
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
        {typeof p.text === 'string' && <p className="font-bold text-[#493B42]">{p.text}</p>}
        {chunks.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {chunks.map((chunk, idx) => (
              <span
                key={idx}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800"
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
      <p className="font-bold text-[#493B42]">{String(p.transcript ?? '')}</p>
      <p className="text-xs text-[#7A5969]">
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

  const collocationWarnings = useCollocationWarnings(items);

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
      if (editingItem.payload.collocation) {
        payload.collocation = editingItem.payload.collocation;
      }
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
    <main className="min-h-screen bg-[#FFF9FA] px-4 py-6 sm:px-6 lg:px-8" id="main-content">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#FBCFE8] bg-white p-5 shadow-[0_6px_20px_rgba(236,72,153,0.08)]">
          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] text-[#9D174D] transition hover:bg-[#FFF1F2]"
              aria-label="Quay lại ứng dụng"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#EC4899]">
                EasyTOEIC · Quản trị kho Game
              </p>
              <h1 className="text-xl font-black text-[#493B42] sm:text-2xl">
                Kiểm duyệt kho nội dung Game
              </h1>
            </div>
          </div>
          {!forbidden && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadQueue()}
              className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-[#FBCFE8] bg-[#FFF9FB] px-4 text-xs font-extrabold text-[#9D174D] transition hover:bg-[#FFF1F2] disabled:opacity-50"
            >
              <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Làm mới
            </button>
          )}
        </header>

        {forbidden ? (
          <section
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs"
          >
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-extrabold text-[#493B42]">
              Bạn chưa có quyền kiểm duyệt kho Game
            </h2>
            <p className="mt-1.5 text-sm text-[#7A5969]">
              Trang này chỉ dành cho tài khoản quản trị viên được cấp quyền{' '}
              <code className="rounded bg-[#FFF1F2] px-1.5 py-0.5 text-xs font-bold text-[#9D174D]">
                game_moderator
              </code>
              .
            </p>
            <Link
              href="/app"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-5 text-sm font-bold text-white shadow-xs hover:from-[#DB2777] hover:to-[#EC4899]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Quay lại EasyTOEIC
            </Link>
          </section>
        ) : (
          <>
            {/* State Tabs & Kind Filters */}
            <div className="space-y-3 rounded-3xl border border-[#FCE7F3] bg-white p-4 shadow-[0_4px_14px_rgba(236,72,153,0.05)]">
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
                          ? 'bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white shadow-xs'
                          : 'border border-[#FCE7F3] bg-[#FFF9FB] text-[#7A5969] hover:bg-[#FFF1F2] hover:text-[#9D174D]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-[#FCE7F3] pt-3">
                <span className="mr-1 text-xs font-bold text-[#7A5969]">Loại mục:</span>
                {(['all', 'vocabulary', 'grammar', 'sentence', 'dictation'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={filterKind === kind}
                    onClick={() => setFilterKind(kind)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      filterKind === kind
                        ? 'bg-[#FCE7F3] text-[#9D174D]'
                        : 'text-[#7A5969] hover:bg-[#FFF9FB]'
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
                className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700"
              >
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {error}
                </span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  aria-label="Đóng thông báo lỗi"
                  className="rounded-lg p-1 hover:bg-rose-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            {loading ? (
              <div className="flex min-h-52 items-center justify-center gap-2 rounded-3xl border border-[#FCE7F3] bg-white text-sm text-[#7A5969]" role="status">
                <LoaderCircle className="h-5 w-5 animate-spin text-[#EC4899]" aria-hidden="true" />
                Đang tải hàng chờ kiểm duyệt…
              </div>
            ) : visibleItems.length === 0 ? (
              <section className="rounded-3xl border border-dashed border-[#FBCFE8] bg-white p-10 text-center">
                <ShieldCheck className="mx-auto h-10 w-10 text-emerald-500" aria-hidden="true" />
                <h2 className="mt-3 text-base font-extrabold text-[#493B42]">
                  Không có mục nào trong danh sách này
                </h2>
                <p className="mt-1 text-xs text-[#7A5969]">
                  Thử chuyển sang trạng thái hoặc loại mục khác để kiểm tra tiếp.
                </p>
              </section>
            ) : (
              <div className="space-y-3">
                {visibleItems.map((item) => {
                  const isBusy = busyItemId === item.itemId;
                  const isEditing = editingItem?.itemId === item.itemId;
                  const isMerging = mergingItem?.itemId === item.itemId;
                  const collocationWarning = collocationWarnings.get(item.itemId);
                  return (
                    <article
                      key={item.itemId}
                      className="rounded-3xl border border-[#FCE7F3] bg-white p-4 shadow-[0_4px_14px_rgba(236,72,153,0.05)] sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FCE7F3] pb-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${KIND_BADGE_STYLES[item.kind]}`}
                          >
                            {KIND_LABELS[item.kind]}
                          </span>
                          <span className="rounded-md bg-[#FFF9FB] px-2 py-0.5 font-mono text-[11px] font-bold text-[#7A5969]">
                            v{item.version}
                          </span>
                          <span className="text-xs font-bold text-[#7A5969] tabular-nums">
                            {item.sourceCount} nguồn
                          </span>
                          <span className="hidden font-mono text-[10px] text-slate-400 sm:inline">
                            {item.itemId}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy || Boolean(collocationWarning)}
                            title={collocationWarning ?? undefined}
                            onClick={() => void runAction(item, 'approve')}
                            className="inline-flex min-h-8 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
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
                            className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-[#FBCFE8] bg-[#FFF9FB] px-3 text-xs font-bold text-[#9D174D] transition hover:bg-[#FFF1F2] disabled:opacity-50"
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
                              className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                            >
                              <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                              Gộp
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runAction(item, 'reject')}
                            className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            Từ chối
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runAction(item, 'hide')}
                            className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                          >
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            Ẩn
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <PayloadPreview item={item} />
                      </div>

                      {collocationWarning && (
                        <div
                          role="alert"
                          className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-900"
                        >
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{collocationWarning}. Sửa cụm hoặc nghĩa trước khi duyệt.</span>
                        </div>
                      )}

                      {item.reports.length > 0 && (
                        <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900">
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
                        <div className="mt-4 space-y-3 rounded-2xl border border-[#FBCFE8] bg-[#FFF9FB] p-4">
                          <p className="text-xs font-extrabold text-[#9D174D]">
                            Chỉnh sửa bản công khai & Duyệt
                          </p>
                          {item.kind === 'vocabulary' ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                              <label className="block text-xs font-bold text-[#493B42]">
                                Từ tiếng Anh
                                <input
                                  type="text"
                                  value={editWord}
                                  onChange={(e) => setEditWord(e.target.value)}
                                  className="mt-1 w-full rounded-xl border border-[#FBCFE8] bg-white px-3 py-2 text-xs font-semibold text-[#493B42]"
                                />
                              </label>
                              <label className="block text-xs font-bold text-[#493B42]">
                                Loại từ
                                <input
                                  type="text"
                                  value={editPos}
                                  onChange={(e) => setEditPos(e.target.value)}
                                  className="mt-1 w-full rounded-xl border border-[#FBCFE8] bg-white px-3 py-2 text-xs font-semibold text-[#493B42]"
                                />
                              </label>
                              <label className="block text-xs font-bold text-[#493B42] sm:col-span-2">
                                Nghĩa tiếng Việt
                                <input
                                  type="text"
                                  value={editMeaning}
                                  onChange={(e) => setEditMeaning(e.target.value)}
                                  className="mt-1 w-full rounded-xl border border-[#FBCFE8] bg-white px-3 py-2 text-xs font-semibold text-[#493B42]"
                                />
                              </label>
                              <label className="block text-xs font-bold text-[#493B42]">
                                Biến thể chấp nhận (phân tách dấu phẩy)
                                <input
                                  type="text"
                                  value={editAccepted}
                                  onChange={(e) => setEditAccepted(e.target.value)}
                                  placeholder="bill, invoice"
                                  className="mt-1 w-full rounded-xl border border-[#FBCFE8] bg-white px-3 py-2 text-xs font-semibold text-[#493B42]"
                                />
                              </label>
                              <label className="block text-xs font-bold text-[#493B42]">
                                Nhóm nghĩa tương đương (tùy chọn)
                                <input
                                  type="text"
                                  value={editEquivalence}
                                  onChange={(e) => setEditEquivalence(e.target.value)}
                                  placeholder="hoa don"
                                  className="mt-1 w-full rounded-xl border border-[#FBCFE8] bg-white px-3 py-2 text-xs font-semibold text-[#493B42]"
                                />
                              </label>
                            </div>
                          ) : (
                            <textarea
                              rows={6}
                              value={editRawJson}
                              onChange={(e) => setEditRawJson(e.target.value)}
                              className="w-full rounded-xl border border-[#FBCFE8] bg-white p-3 font-mono text-xs text-[#493B42]"
                            />
                          )}
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingItem(null)}
                              className="min-h-8 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#7A5969]"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSaveEdit()}
                              className="min-h-8 rounded-xl bg-[#EC4899] px-4 text-xs font-extrabold text-white hover:bg-[#DB2777] disabled:opacity-50"
                            >
                              Lưu & Duyệt
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Merge */}
                      {isMerging && (
                        <div className="mt-4 flex flex-wrap items-end gap-2 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                          <label className="min-w-0 flex-1 text-xs font-bold text-amber-950">
                            Mã UUID mục từ vựng đã duyệt muốn gộp vào:
                            <input
                              type="text"
                              value={mergeTargetId}
                              onChange={(e) => setMergeTargetId(e.target.value)}
                              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                              className="mt-1 w-full rounded-xl border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-[#493B42]"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setMergingItem(null)}
                            className="min-h-9 rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-amber-900"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || !mergeTargetId.trim()}
                            onClick={() =>
                              void runAction(item, 'merge', { targetId: mergeTargetId.trim() })
                            }
                            className="min-h-9 rounded-xl bg-amber-600 px-4 text-xs font-extrabold text-white hover:bg-amber-700 disabled:opacity-50"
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
                        className="rounded-xl border border-[#FBCFE8] bg-white px-3.5 py-2 text-xs font-bold text-[#9D174D] hover:bg-[#FFF1F2]"
                      >
                        Trang trước
                      </button>
                    )}
                    {items.length === PAGE_SIZE && (
                      <button
                        type="button"
                        onClick={() => setPage((p) => p + 1)}
                        className="rounded-xl border border-[#FBCFE8] bg-white px-3.5 py-2 text-xs font-bold text-[#9D174D] hover:bg-[#FFF1F2]"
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
