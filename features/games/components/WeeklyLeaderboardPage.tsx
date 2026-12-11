'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crown,
  Gamepad2,
  History,
  LoaderCircle,
  Medal,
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

function PodiumCard({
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
  const styles =
    place === 1
      ? {
          wrap: 'order-2 border-peach-fg/30 bg-gradient-to-b from-peach-bg to-surface sm:-mt-4 shadow-lift',
          avatarSize: 'h-16 w-16 text-lg',
          avatarFallback: 'bg-peach-fg',
          badge: 'bg-peach-bg text-peach-fg',
          icon: <Crown className="h-4 w-4 text-peach-fg" aria-hidden="true" />,
        }
      : place === 2
        ? {
            wrap: 'order-1 border-line bg-gradient-to-b from-tint to-surface',
            avatarSize: 'h-14 w-14 text-base',
            avatarFallback: 'bg-ink-2',
            badge: 'bg-tint text-ink-2',
            icon: <Medal className="h-4 w-4 text-ink-2" aria-hidden="true" />,
          }
        : {
            wrap: 'order-3 border-rose-fg/30 bg-gradient-to-b from-rose-bg to-surface',
            avatarSize: 'h-14 w-14 text-base',
            avatarFallback: 'bg-rose-fg',
            badge: 'bg-rose-bg text-rose-fg',
            icon: <Medal className="h-4 w-4 text-rose-fg" aria-hidden="true" />,
          };

  return (
    <div
      className={`flex flex-col items-center rounded-3xl border p-4 text-center ${styles.wrap} ${
        row.isMe ? 'ring-2 ring-accent' : ''
      }`}
    >
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${styles.badge}`}
      >
        {styles.icon}
        Hạng #{row.rank}
      </span>
      <div className="mt-3">
        <PlayerAvatarCircle
          avatarUrl={avatarUrl}
          displayName={row.displayName}
          sizeClassName={styles.avatarSize}
          fallbackClassName={styles.avatarFallback}
          onImgError={onAvatarError}
        />
      </div>
      <p className="mt-2 max-w-[140px] truncate text-sm font-black text-ink">
        {row.isMe ? `${row.displayName} (Bạn)` : row.displayName}
      </p>
      <p className="mt-1 text-lg font-black tabular-nums text-accent-text">
        {row.totalScore.toLocaleString('vi-VN')} điểm
      </p>
      <p className="text-[11px] font-semibold text-ink-2">
        {row.gamesPlayed} ván · {row.totalCorrect} câu đúng
      </p>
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
      className="min-h-screen bg-gradient-to-b from-canvas-2 via-canvas to-tint px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-[1760px] space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/app/games"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-accent-text shadow-2xs hover:bg-tint"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Sảnh Game
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-ink">
                <Trophy className="h-5 w-5 text-no-text" aria-hidden="true" />
                Bảng xếp hạng tuần
              </h1>
              <p className="text-xs font-medium text-ink-2">
                Tính theo giờ Việt Nam (Thứ Hai 00:00 → Thứ Hai kế tiếp)
                {data && (
                  <>
                    {' '}
                    · Tuần {formatVnDate(data.weekStart)} – {formatVnDate(data.weekEnd)}
                  </>
                )}
              </p>
            </div>
          </div>

          <Link
            href="/app/games/history"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-extrabold text-ink shadow-2xs hover:bg-tint"
          >
            <History className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
            Lịch sử chơi
          </Link>
        </header>

        {/* Filter Bar: All Games OR Per-Game (8 games) */}
        <section
          aria-label="Lọc bảng xếp hạng theo trò chơi"
          className="rounded-3xl border border-line bg-surface p-4 shadow-[0_6px_20px_rgba(236,72,153,0.06)]"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setKindFilter(null);
                setPage(0);
              }}
              data-filter-kind="all"
              aria-pressed={kindFilter === null}
              className={`rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition ${
                kindFilter === null
                  ? 'border-accent bg-accent text-on-accent shadow-xs'
                  : 'border-line bg-canvas text-ink hover:bg-tint'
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
                data-filter-kind={g.kind}
                aria-pressed={kindFilter === g.kind}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  kindFilter === g.kind
                    ? 'border-accent bg-accent text-on-accent shadow-xs'
                    : 'border-line bg-canvas text-ink hover:bg-tint'
                }`}
              >
                {g.title}
              </button>
            ))}
          </div>
        </section>

        {/* Pinned Current User Standing Card (adapted from ThinkUI Rally pattern) */}
        {!loading && data && (
          <section
            aria-label="Vị trí của bạn tuần này"
            data-leaderboard-me="true"
            className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-accent/60 bg-gradient-to-r from-tint via-white to-canvas-2 px-5 py-4 shadow-xs"
          >
            {data.me ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent text-sm font-black text-on-accent shadow-xs">
                    #{data.me.rank}
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-accent-text">
                      Vị trí của bạn · {selectedLabel}
                    </p>
                    <p className="text-sm font-black text-ink">
                      {data.me.totalScore.toLocaleString('vi-VN')} điểm · {data.me.gamesPlayed} ván hoàn thành
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs font-bold text-ink-2">
                  {data.me.gapToNextRank !== null && data.me.gapToNextRank > 0 ? (
                    <span>
                      Còn{' '}
                      <strong className="text-accent-text">
                        {data.me.gapToNextRank.toLocaleString('vi-VN')} điểm
                      </strong>{' '}
                      để vượt hạng kế trên
                    </span>
                  ) : (
                    <span className="text-ok-text">Bạn đang dẫn đầu bảng tuần này!</span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-sm font-black text-ink">
                    Bạn chưa có điểm tuần này ({selectedLabel})
                  </p>
                  <p className="text-xs font-medium text-ink-2">
                    Hoàn thành một ván chơi bất kỳ (Tự luyện, So tài hoặc Phòng bạn bè) để lên bảng xếp hạng!
                  </p>
                </div>
                <Link
                  href="/app/games"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-2xl bg-accent px-4 text-xs font-extrabold text-on-accent shadow-xs hover:bg-accent"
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
            <Trophy className="mx-auto h-10 w-10 text-no-text" aria-hidden="true" />
            <h2 className="mt-3 text-base font-black text-ink">
              Chưa có ai ghi điểm tuần này ở mục {selectedLabel}
            </h2>
            <p className="mt-1 text-xs font-medium text-ink-2">
              Hãy là người đầu tiên giữ vị trí #1 của tuần này!
            </p>
            <Link
              href="/app/games"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-2xl bg-accent px-5 text-xs font-extrabold text-on-accent shadow-sm"
            >
              Chơi ngay
            </Link>
          </section>
        ) : (
          <>
            {/* Top 3 Podium (shown on page 1 when at least 1 player exists) */}
            {page === 0 && data.topThree.length > 0 && (
              <section
                aria-label="Bục vinh danh Top 3"
                className="grid gap-3 pt-2 sm:grid-cols-3 sm:items-end"
              >
                {data.topThree[1] && (
                  <PodiumCard
                    row={data.topThree[1]}
                    place={2}
                    avatarUrl={resolveAvatarUrl(data.topThree[1].avatarPath)}
                    onAvatarError={() => markAvatarFailed(data.topThree[1]!.avatarPath)}
                  />
                )}
                {data.topThree[0] && (
                  <PodiumCard
                    row={data.topThree[0]}
                    place={1}
                    avatarUrl={resolveAvatarUrl(data.topThree[0].avatarPath)}
                    onAvatarError={() => markAvatarFailed(data.topThree[0]!.avatarPath)}
                  />
                )}
                {data.topThree[2] && (
                  <PodiumCard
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
                  <thead className="border-b border-line bg-canvas-2 text-[11px] font-extrabold uppercase tracking-wide text-accent-text">
                    <tr>
                      <th className="px-4 py-3">Hạng</th>
                      <th className="px-4 py-3">Người chơi</th>
                      <th className="px-4 py-3 text-right">Số ván</th>
                      <th className="px-4 py-3 text-right">Câu đúng</th>
                      <th className="px-4 py-3 text-right">Tổng điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70">
                    {data.rows.map((row) => (
                      <tr
                        key={row.userId}
                        className={row.isMe ? 'bg-tint/75 font-extrabold' : 'hover:bg-canvas'}
                      >
                        <td className="px-4 py-3 font-black tabular-nums text-accent-text">
                          #{row.rank}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <PlayerAvatarCircle
                              avatarUrl={resolveAvatarUrl(row.avatarPath)}
                              displayName={row.displayName}
                              sizeClassName="h-7 w-7 text-[11px]"
                              fallbackClassName={
                                row.isMe
                                  ? 'bg-accent'
                                  : 'bg-sky-fg'
                              }
                              onImgError={() => markAvatarFailed(row.avatarPath)}
                            />
                            <span className="font-bold text-ink">
                              {row.isMe ? `${row.displayName} (Bạn)` : row.displayName}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink-2">
                          {row.gamesPlayed}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink-2">
                          {row.totalCorrect}
                        </td>
                        <td className="px-4 py-3 text-right font-black tabular-nums text-accent-text">
                          {row.totalScore.toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    ))}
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
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-accent-text disabled:opacity-40"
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
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-accent-text disabled:opacity-40"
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
