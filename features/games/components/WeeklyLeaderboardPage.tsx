'use client';

/*
 * Game-filter chips ported from Lucian UX/UI Prompt (#019 Interest chips).
 * Copyright (c) Lucian Labs — MIT License (https://lucianlabs.dev/uxui-prompt)
 */
import '../../synonym-practice/components/lucian-synonym.css';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Crown,
  Gamepad2,
  History,
  LoaderCircle,
  Medal,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { GAME_CATALOG, type GameKind } from '../config/gameCatalog';
import {
  getWeeklyLeaderboard,
  type WeeklyLeaderboardData,
  type WeeklyLeaderboardRow,
} from '../server/leaderboard';
import { useAvatarUrls } from '../hooks/useAvatarUrls';
import { PlayerAvatarCircle } from './PlayerAvatarCircle';

const PAGE_SIZE = 20;

function formatVnDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
  }).format(d);
}

function PodiumColumn({
  row,
  place,
  avatarUrl,
  onAvatarError,
}: {
  row: WeeklyLeaderboardRow;
  place: 1 | 2 | 3;
  avatarUrl: string | undefined;
  onAvatarError: () => void;
}) {
  const isFirst = place === 1;
  const isSecond = place === 2;

  const colPosition = isFirst
    ? 'col-start-2 row-start-1'
    : isSecond
      ? 'col-start-1 row-start-1'
      : 'col-start-3 row-start-1';

  const avatarSize = isFirst ? 'h-20 w-20 sm:h-24 sm:w-24 text-xl' : 'h-16 w-16 sm:h-20 sm:w-20 text-lg';
  const avatarRing = isFirst
    ? 'ring-4 ring-amber-400 ring-offset-4 ring-offset-surface'
    : isSecond
      ? 'ring-4 ring-slate-400/80 dark:ring-slate-300/60 ring-offset-4 ring-offset-surface'
      : 'ring-4 ring-orange-400/80 ring-offset-4 ring-offset-surface';

  const avatarFallback = isFirst
    ? 'bg-amber-500'
    : isSecond
      ? 'bg-slate-500'
      : 'bg-orange-500';

  const badgeTone = isFirst
    ? 'border-amber-400/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
    : isSecond
      ? 'border-slate-400/35 bg-slate-500/12 text-slate-700 dark:text-slate-200'
      : 'border-orange-400/35 bg-orange-500/12 text-orange-700 dark:text-orange-300';

  const pedestalTone = isFirst
    ? 'h-20 sm:h-24 border-amber-400/35 bg-gradient-to-b from-amber-400/20 via-amber-400/10 to-transparent text-amber-600/35 dark:text-amber-300/30'
    : isSecond
      ? 'h-14 sm:h-16 border-slate-400/30 bg-gradient-to-b from-slate-400/15 via-slate-400/5 to-transparent text-slate-500/30 dark:text-slate-300/25'
      : 'h-10 sm:h-12 border-orange-400/30 bg-gradient-to-b from-orange-400/15 via-orange-400/5 to-transparent text-orange-600/30 dark:text-orange-300/25';

  return (
    <div className={`flex min-w-0 flex-col items-center text-center ${colPosition}`}>
      <div className="space-y-2.5 pb-3">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-extrabold tabular-nums ${badgeTone}`}
        >
          {isFirst ? (
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Medal className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Hạng #{row.rank}
        </span>

        <div className="flex justify-center">
          <div className={`rounded-full ${avatarRing} ${row.isMe ? 'shadow-[0_0_0_2px_var(--accent)]' : ''}`}>
            <PlayerAvatarCircle
              avatarUrl={avatarUrl}
              displayName={row.displayName}
              sizeClassName={avatarSize}
              fallbackClassName={avatarFallback}
              onImgError={onAvatarError}
            />
          </div>
        </div>

        <div className="min-w-0 px-1">
          <p className="mx-auto max-w-[140px] truncate text-sm font-black text-ink">
            {row.isMe ? `${row.displayName} (Bạn)` : row.displayName}
          </p>
          <p className="mt-0.5 text-sm sm:text-base font-black tabular-nums text-accent-text">
            {row.totalScore.toLocaleString('vi-VN')} điểm
          </p>
          <p className="text-[11px] font-semibold text-ink-2 tabular-nums">
            {row.gamesPlayed} ván · {row.totalCorrect} câu đúng
          </p>
        </div>
      </div>

      <div
        aria-hidden="true"
        className={`flex w-full items-center justify-center rounded-t-2xl border border-b-0 font-black text-2xl sm:text-3xl select-none ${pedestalTone}`}
      >
        {row.rank}
      </div>
    </div>
  );
}

export function WeeklyLeaderboardPage() {
  const [kindFilter, setKindFilter] = useState<GameKind | null>(null);
  const [page, setPage] = useState(0);
  const [data, setData] = useState<WeeklyLeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { resolve: resolveAvatarUrl, markFailed: markAvatarFailed } = useAvatarUrls(
    [...(data?.topThree ?? []), ...(data?.rows ?? [])].map((row) => row.avatarPath),
  );

  const loadBoard = useCallback(async (isActive: () => boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await getWeeklyLeaderboard({
        kind: kindFilter,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      if (!isActive()) return;
      setData(res);
    } catch (cause) {
      if (!isActive()) return;
      setError(cause instanceof Error ? cause.message : 'Không thể tải bảng xếp hạng tuần.');
    } finally {
      if (isActive()) setLoading(false);
    }
  }, [kindFilter, page]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadBoard(() => active);
    });
    return () => {
      active = false;
    };
  }, [loadBoard]);

  const totalPages = Math.max(1, Math.ceil((data?.totalPlayers ?? 0) / PAGE_SIZE));
  const selectedLabel =
    kindFilter === null
      ? 'Tất cả 8 game'
      : GAME_CATALOG.find((g) => g.kind === kindFilter)?.title ?? 'Game';

  return (
    <main
      id="main-content"
      className="ux-synonym min-h-screen bg-canvas px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-[1760px] space-y-5">
        {/* Clean Sakura Hero Banner (no mascot) */}
        <header className="relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-[#FFF4F8] via-[#FCE7F3]/75 to-[#FFF9FB] p-5 shadow-[0_14px_36px_rgba(236,72,153,0.10)] dark:from-[#241623] dark:via-[#2E1A2D] dark:to-[#1C121D] sm:p-7">
          <svg
            aria-hidden="true"
            viewBox="0 0 800 200"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-55 dark:opacity-25"
          >
            <path
              d="M0,160 C220,110 430,195 630,128 C720,100 770,115 800,132 L800,200 L0,200 Z"
              fill="var(--tint)"
            />
          </svg>

          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/app/games"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface/90 px-3 text-xs font-extrabold text-accent-text shadow-2xs transition hover:border-accent/50 hover:bg-tint active:scale-[0.97]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Sảnh Game
                </Link>
                {data && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-[11px] font-extrabold text-accent-text tabular-nums">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    Tuần {formatVnDate(data.weekStart)} – {formatVnDate(data.weekEnd)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-400/30">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">
                    Bảng xếp hạng tuần
                  </h1>
                  <p className="text-xs font-medium text-ink-2">
                    Tính theo giờ Việt Nam (Thứ Hai 00:00 → Thứ Hai kế tiếp)
                  </p>
                </div>
              </div>
            </div>

            <Link
              href="/app/games/history"
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-2xl border border-line bg-surface/95 px-4 text-xs font-extrabold text-ink shadow-2xs transition hover:border-accent/50 hover:bg-tint hover:text-accent-text active:scale-[0.97] md:self-center"
            >
              <History className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              Lịch sử chơi
            </Link>
          </div>
        </header>

        {/* Filter Bar: All Games OR Per-Game (Lucian #019 Chips) */}
        <section
          aria-label="Lọc bảng xếp hạng theo trò chơi"
          className="rounded-3xl border border-line bg-surface p-4 shadow-[0_6px_20px_rgba(236,72,153,0.05)]"
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => {
                setKindFilter(null);
                setPage(0);
              }}
              data-filter-kind="all"
              aria-pressed={kindFilter === null}
              className={`u019-chip shrink-0 border ${
                kindFilter === null
                  ? 'border-accent bg-accent text-on-accent'
                  : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
              }`}
            >
              <i aria-hidden="true">
                <svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.4" /></svg>
              </i>
              Tất cả game
            </button>
            {GAME_CATALOG.map((g) => {
              const active = kindFilter === g.kind;
              return (
                <button
                  key={g.kind}
                  type="button"
                  onClick={() => {
                    setKindFilter(g.kind);
                    setPage(0);
                  }}
                  data-filter-kind={g.kind}
                  aria-pressed={active}
                  className={`u019-chip shrink-0 border ${
                    active
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
                  }`}
                >
                  <i aria-hidden="true">
                    <svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.4" /></svg>
                  </i>
                  {g.title}
                </button>
              );
            })}
          </div>
        </section>

        {/* Pinned Current User Standing Card (Full Light & Dark Mode) */}
        {!loading && data && (
          <section
            aria-label="Vị trí của bạn tuần này"
            data-leaderboard-me="true"
            className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-accent/45 bg-gradient-to-r from-tint/80 via-surface to-canvas-2 px-5 py-4 shadow-[0_6px_18px_rgba(236,72,153,0.07)]"
          >
            {data.me ? (
              <>
                <div className="flex items-center gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent text-sm font-black text-on-accent shadow-xs tabular-nums">
                    #{data.me.rank}
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-accent-text">
                      Vị trí của bạn · {selectedLabel}
                    </p>
                    <p className="text-sm font-black text-ink tabular-nums">
                      {data.me.totalScore.toLocaleString('vi-VN')} điểm · {data.me.gamesPlayed} ván hoàn thành
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs font-bold text-ink-2">
                  {data.me.gapToNextRank !== null && data.me.gapToNextRank > 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-surface px-3 py-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                      <span>
                        Còn{' '}
                        <strong className="text-accent-text tabular-nums">
                          {data.me.gapToNextRank.toLocaleString('vi-VN')} điểm
                        </strong>{' '}
                        để vượt hạng kế trên
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-ok-text/30 bg-ok-bg px-3 py-1.5 text-ok-text">
                      <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                      Bạn đang dẫn đầu bảng tuần này!
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="space-y-0.5">
                  <p className="text-sm font-black text-ink">
                    Bạn chưa có điểm tuần này ({selectedLabel})
                  </p>
                  <p className="text-xs font-medium text-ink-2">
                    Hoàn thành một ván chơi bất kỳ (Tự luyện, So tài hoặc Phòng bạn bè) để lên bảng xếp hạng!
                  </p>
                </div>
                <Link
                  href="/app/games"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-2xl bg-accent px-4 text-xs font-extrabold text-on-accent shadow-[0_6px_16px_rgba(236,72,153,0.25)] transition hover:opacity-95 active:scale-[0.97]"
                >
                  <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                  Chơi ngay
                </Link>
              </>
            )}
          </section>
        )}

        {loading ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-3xl border border-line bg-surface py-14 text-sm font-bold text-ink-2"
          >
            <LoaderCircle className="h-5 w-5 animate-spin text-accent-text" aria-hidden="true" />
            Đang tổng hợp bảng xếp hạng tuần…
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-fg/30 bg-surface p-8 text-center"
          >
            <AlertTriangle className="mx-auto h-8 w-8 text-rose-fg" aria-hidden="true" />
            <p className="mt-2 text-sm font-bold text-ink">{error}</p>
          </div>
        ) : !data || data.rows.length === 0 ? (
          <section
            aria-label="Bảng xếp hạng trống"
            className="rounded-3xl border border-dashed border-line bg-surface p-10 text-center"
          >
            <Trophy className="mx-auto h-10 w-10 text-amber-500" aria-hidden="true" />
            <h2 className="mt-3 text-base font-black text-ink">
              Chưa có ai ghi điểm tuần này ở mục {selectedLabel}
            </h2>
            <p className="mt-1 text-xs font-medium text-ink-2">
              Hãy là người đầu tiên giữ vị trí #1 của tuần này!
            </p>
            <Link
              href="/app/games"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-2xl bg-accent px-5 text-xs font-extrabold text-on-accent shadow-sm transition hover:opacity-95 active:scale-[0.97]"
            >
              Chơi ngay
            </Link>
          </section>
        ) : (
          <>
            {/* True 3-Tier Top 3 Podium (always centers #1 even with 1 or 2 players) */}
            {page === 0 && data.topThree.length > 0 && (
              <section
                aria-label="Bục vinh danh Top 3"
                className="grid grid-cols-3 items-end gap-2 rounded-[1.75rem] border border-line bg-gradient-to-b from-surface via-surface to-tint/40 px-3 pb-0 pt-7 shadow-[0_10px_28px_rgba(236,72,153,0.06)] sm:gap-5 sm:px-8"
              >
                {data.topThree[1] && (
                  <PodiumColumn
                    row={data.topThree[1]}
                    place={2}
                    avatarUrl={resolveAvatarUrl(data.topThree[1].avatarPath)}
                    onAvatarError={() => markAvatarFailed(data.topThree[1]!.avatarPath)}
                  />
                )}
                {data.topThree[0] && (
                  <PodiumColumn
                    row={data.topThree[0]}
                    place={1}
                    avatarUrl={resolveAvatarUrl(data.topThree[0].avatarPath)}
                    onAvatarError={() => markAvatarFailed(data.topThree[0]!.avatarPath)}
                  />
                )}
                {data.topThree[2] && (
                  <PodiumColumn
                    row={data.topThree[2]}
                    place={3}
                    avatarUrl={resolveAvatarUrl(data.topThree[2].avatarPath)}
                    onAvatarError={() => markAvatarFailed(data.topThree[2]!.avatarPath)}
                  />
                )}
              </section>
            )}

            {/* Ranked Table */}
            <section
              aria-label="Bảng xếp hạng chi tiết"
              className="overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_8px_24px_rgba(236,72,153,0.06)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-canvas-2 text-[11px] font-extrabold uppercase tracking-wide text-ink-2">
                    <tr>
                      <th className="px-4 py-3.5">Hạng</th>
                      <th className="px-4 py-3.5">Người chơi</th>
                      <th className="px-4 py-3.5 text-right">Số ván</th>
                      <th className="px-4 py-3.5 text-right">Câu đúng</th>
                      <th className="px-4 py-3.5 text-right">Tổng điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.rows.map((row) => {
                      const rankPill =
                        row.rank === 1
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/35'
                          : row.rank === 2
                            ? 'bg-slate-500/12 text-slate-700 dark:text-slate-200 border-slate-400/30'
                            : row.rank === 3
                              ? 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-400/30'
                              : 'bg-canvas-2 text-ink-2 border-line';
                      return (
                        <tr
                          key={row.userId}
                          className={`transition-colors ${row.isMe ? 'bg-tint/75 font-extrabold' : 'hover:bg-canvas-2/60'}`}
                        >
                          <td className="px-4 py-3">
                            <span className={`inline-flex min-w-8 items-center justify-center rounded-lg border px-2 py-0.5 text-[11px] font-black tabular-nums ${rankPill}`}>
                              #{row.rank}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <PlayerAvatarCircle
                                avatarUrl={resolveAvatarUrl(row.avatarPath)}
                                displayName={row.displayName}
                                sizeClassName="h-8 w-8 text-[11px]"
                                fallbackClassName={row.isMe ? 'bg-accent' : 'bg-sky-fg'}
                                onImgError={() => markAvatarFailed(row.avatarPath)}
                              />
                              <span className="font-bold text-ink">
                                {row.isMe ? `${row.displayName} (Bạn)` : row.displayName}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink-2">
                            {row.gamesPlayed}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink-2">
                            {row.totalCorrect}
                          </td>
                          <td className="px-4 py-3 text-right font-black tabular-nums text-accent-text">
                            {row.totalScore.toLocaleString('vi-VN')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-line bg-surface px-3.5 text-xs font-bold text-accent-text transition hover:bg-tint active:scale-[0.97] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Trang trước
                </button>
                <span className="text-xs font-bold tabular-nums text-ink-2">
                  Trang {page + 1}/{totalPages} · {data.totalPlayers} người chơi
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-line bg-surface px-3.5 text-xs font-bold text-accent-text transition hover:bg-tint active:scale-[0.97] disabled:opacity-40 cursor-pointer"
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
