'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gamepad2,
  History,
  LoaderCircle,
  Trophy,
} from 'lucide-react';
import {
  GAME_CATALOG,
  getGameCatalogEntry,
  type GameKind,
  type GameMode,
} from '../config/gameCatalog';
import { getGameHistory, type GameHistoryEntry } from '../server/history';

const PAGE_SIZE = 20;

const MODE_LABELS: Record<GameMode, string> = {
  solo: 'Tự luyện',
  quick: 'So tài',
  friends: 'Phòng bạn bè',
};

function formatVnDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function GameHistoryPage() {
  const [kindFilter, setKindFilter] = useState<GameKind | null>(null);
  const [modeFilter, setModeFilter] = useState<GameMode | null>(null);
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<GameHistoryEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async (isActive: () => boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await getGameHistory({
        kind: kindFilter,
        mode: modeFilter,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      if (!isActive()) return;
      setItems(res.items);
      setTotal(res.total);
    } catch (cause) {
      if (!isActive()) return;
      setError(cause instanceof Error ? cause.message : 'Không thể tải lịch sử chơi Game.');
    } finally {
      if (isActive()) setLoading(false);
    }
  }, [kindFilter, modeFilter, page]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadHistory(() => active);
    });
    return () => {
      active = false;
    };
  }, [loadHistory]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main
      id="main-content"
      className="min-h-screen bg-gradient-to-b from-[#FFF7FA] via-[#FFFBFD] to-[#FFF1F6] px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/app?tab=games"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#9D174D] shadow-2xs hover:bg-[#FFF1F2]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Sảnh Game
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-[#493B42]">
                <History className="h-5 w-5 text-[#EC4899]" aria-hidden="true" />
                Lịch sử chơi Game
              </h1>
              <p className="text-xs font-medium text-[#7A5969]">
                Xem lại từng câu đã làm, đáp án chuẩn và ôn lại câu sai (không ảnh hưởng lịch sử luyện đề).
              </p>
            </div>
          </div>

          <Link
            href="/app/games/leaderboard"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3.5 text-xs font-extrabold text-[#493B42] shadow-2xs hover:bg-[#FFF1F2]"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            Bảng xếp hạng tuần
          </Link>
        </header>

        {/* Filters: Game Kind + Mode */}
        <section
          aria-label="Bộ lọc lịch sử chơi"
          className="space-y-3 rounded-3xl border border-[#FCE7F3] bg-white p-4 shadow-[0_6px_20px_rgba(236,72,153,0.06)]"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setKindFilter(null);
                setPage(0);
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                kindFilter === null
                  ? 'border-[#EC4899] bg-[#EC4899] text-white'
                  : 'border-[#FCE7F3] bg-[#FFFBFD] text-[#493B42] hover:bg-[#FFF1F2]'
              }`}
            >
              Tất cả game
            </button>
            {GAME_CATALOG.map((g) => (
              <button
                key={g.kind}
                type="button"
                onClick={() => {
                  setKindFilter(g.kind);
                  setPage(0);
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  kindFilter === g.kind
                    ? 'border-[#EC4899] bg-[#EC4899] text-white'
                    : 'border-[#FCE7F3] bg-[#FFFBFD] text-[#493B42] hover:bg-[#FFF1F2]'
                }`}
              >
                {g.title}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#FCE7F3] pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {([null, 'solo', 'quick', 'friends'] as const).map((m) => (
                <button
                  key={m ?? 'all'}
                  type="button"
                  onClick={() => {
                    setModeFilter(m);
                    setPage(0);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                    modeFilter === m
                      ? 'bg-[#FFF1F2] text-[#9D174D] ring-1 ring-[#F472B6]'
                      : 'text-[#7A5969] hover:bg-slate-50'
                  }`}
                >
                  {m === null ? 'Mọi chế độ' : MODE_LABELS[m]}
                </button>
              ))}
            </div>
            <span className="text-xs font-bold tabular-nums text-[#7A5969]">
              Tổng: {total} ván
            </span>
          </div>
        </section>

        {/* Content */}
        {loading ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-3xl border border-[#FCE7F3] bg-white py-14 text-sm font-bold text-[#7A5969]"
          >
            <LoaderCircle className="h-5 w-5 animate-spin text-[#EC4899]" aria-hidden="true" />
            Đang tải lịch sử chơi…
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-8 text-center"
          >
            <AlertTriangle className="mx-auto h-8 w-8 text-rose-500" aria-hidden="true" />
            <p className="mt-2 text-sm font-bold text-[#493B42]">{error}</p>
          </div>
        ) : items.length === 0 ? (
          <section
            aria-label="Chưa có lịch sử chơi"
            className="rounded-3xl border border-dashed border-[#FBCFE8] bg-white p-10 text-center"
          >
            <Gamepad2 className="mx-auto h-10 w-10 text-[#EC4899]/70" aria-hidden="true" />
            <h2 className="mt-3 text-base font-black text-[#493B42]">Chưa có ván chơi nào</h2>
            <p className="mt-1 text-xs font-medium text-[#7A5969]">
              Hoàn thành một ván Tự luyện, So tài hoặc Phòng bạn bè để lưu lịch sử và xem lại đáp án tại đây.
            </p>
            <Link
              href="/app?tab=games"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-5 text-xs font-extrabold text-white shadow-sm hover:from-[#DB2777] hover:to-[#EC4899]"
            >
              Chơi ngay
            </Link>
          </section>
        ) : (
          <>
            <ul className="space-y-2.5" aria-label="Danh sách ván chơi đã lưu">
              {items.map((entry) => {
                const game = getGameCatalogEntry(entry.kind);
                return (
                  <li
                    key={entry.sessionId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FCE7F3] bg-white px-4 py-3.5 shadow-2xs transition hover:border-[#F9A8D4]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-[#493B42]">{game.title}</span>
                        <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-extrabold text-[#9D174D]">
                          {MODE_LABELS[entry.mode]}
                        </span>
                        {entry.rank !== null && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-700">
                            Hạng #{entry.rank}/{entry.playerCount}
                          </span>
                        )}
                        {entry.status === 'abandoned' && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                            Bỏ dở
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-[#7A5969]">
                        {formatVnDateTime(entry.finishedAt)} · Đúng{' '}
                        <strong className="text-[#493B42]">
                          {entry.correct}/{entry.length}
                        </strong>{' '}
                        {game.unitLabel}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-base font-black tabular-nums text-[#EC4899]">
                        {entry.score} điểm
                      </span>
                      <Link
                        href={`/app/games/play/${entry.sessionId}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#FBCFE8] bg-[#FFF9FB] px-3 text-xs font-extrabold text-[#9D174D] hover:bg-[#FFF1F2]"
                      >
                        Xem lại
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Pagination (20 per page) */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#9D174D] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Trang trước
                </button>
                <span className="text-xs font-bold tabular-nums text-[#7A5969]">
                  Trang {page + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#9D174D] disabled:opacity-40"
                >
                  Trang sau
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
