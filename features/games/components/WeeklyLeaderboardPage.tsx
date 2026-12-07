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
import { signAvatarUrls } from '../server/avatarUrls';

const PAGE_SIZE = 20;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function resolveAvatarUrl(
  path: string | null | undefined,
  urls: Record<string, string>,
  failed: ReadonlySet<string>,
): string | undefined {
  if (!path || failed.has(path)) return undefined;
  return urls[path];
}

/** Shows the signed avatar image when available, else the colored-initials fallback. */
function PlayerAvatarCircle({
  avatarUrl,
  displayName,
  sizeClassName,
  fallbackClassName,
  onImgError,
}: {
  avatarUrl: string | undefined;
  displayName: string;
  sizeClassName: string;
  fallbackClassName: string;
  onImgError: () => void;
}) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={displayName}
        onError={onImgError}
        className={`shrink-0 rounded-full object-cover shadow-sm ${sizeClassName}`}
      />
    );
  }
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full font-black text-white shadow-sm ${sizeClassName} ${fallbackClassName}`}
    >
      {getInitials(displayName)}
    </div>
  );
}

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
          wrap: 'order-2 border-amber-300 bg-gradient-to-b from-amber-50/90 to-white sm:-mt-4 shadow-[0_12px_28px_rgba(245,158,11,0.16)]',
          avatarSize: 'h-16 w-16 text-lg',
          avatarFallback: 'bg-gradient-to-br from-amber-400 to-orange-500',
          badge: 'bg-amber-100 text-amber-800',
          icon: <Crown className="h-4 w-4 text-amber-500" aria-hidden="true" />,
        }
      : place === 2
        ? {
            wrap: 'order-1 border-slate-200 bg-gradient-to-b from-slate-50 to-white',
            avatarSize: 'h-14 w-14 text-base',
            avatarFallback: 'bg-gradient-to-br from-slate-400 to-slate-600',
            badge: 'bg-slate-100 text-slate-700',
            icon: <Medal className="h-4 w-4 text-slate-500" aria-hidden="true" />,
          }
        : {
            wrap: 'order-3 border-orange-200 bg-gradient-to-b from-orange-50/60 to-white',
            avatarSize: 'h-14 w-14 text-base',
            avatarFallback: 'bg-gradient-to-br from-orange-400 to-amber-700',
            badge: 'bg-orange-100 text-orange-800',
            icon: <Medal className="h-4 w-4 text-orange-600" aria-hidden="true" />,
          };

  return (
    <div
      className={`flex flex-col items-center rounded-3xl border p-4 text-center ${styles.wrap} ${
        row.isMe ? 'ring-2 ring-[#EC4899]' : ''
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
      <p className="mt-2 max-w-[140px] truncate text-sm font-black text-[#493B42]">
        {row.isMe ? `${row.displayName} (Bạn)` : row.displayName}
      </p>
      <p className="mt-1 text-lg font-black tabular-nums text-[#EC4899]">
        {row.totalScore.toLocaleString('vi-VN')} điểm
      </p>
      <p className="text-[11px] font-semibold text-[#7A5969]">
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
  const [avatarUrls, setAvatarUrls] = useState<Record<string, string>>({});
  const [failedAvatars, setFailedAvatars] = useState<ReadonlySet<string>>(new Set());

  const markAvatarFailed = useCallback((path: string | null | undefined) => {
    if (!path) return;
    setFailedAvatars((prev) => (prev.has(path) ? prev : new Set(prev).add(path)));
  }, []);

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

  // Sign every avatar path shown on this page (podium + table) in one batch —
  // the bucket's RLS only lets a user sign their own, so other players'
  // avatars must be signed server-side (see /api/avatars/sign).
  useEffect(() => {
    if (!data) return;
    let active = true;
    const paths = [...data.topThree, ...data.rows].map((row) => row.avatarPath);
    void signAvatarUrls(paths).then((urls) => {
      if (active && Object.keys(urls).length > 0) {
        setAvatarUrls((prev) => ({ ...prev, ...urls }));
      }
    });
    return () => {
      active = false;
    };
  }, [data]);

  const totalPages = Math.max(1, Math.ceil((data?.totalPlayers ?? 0) / PAGE_SIZE));
  const selectedLabel =
    kindFilter === null
      ? 'Tất cả 8 game'
      : GAME_CATALOG.find((g) => g.kind === kindFilter)?.title ?? 'Game';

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
                <Trophy className="h-5 w-5 text-amber-500" aria-hidden="true" />
                Bảng xếp hạng tuần
              </h1>
              <p className="text-xs font-medium text-[#7A5969]">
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
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3.5 text-xs font-extrabold text-[#493B42] shadow-2xs hover:bg-[#FFF1F2]"
          >
            <History className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
            Lịch sử chơi
          </Link>
        </header>

        {/* Filter Bar: All Games OR Per-Game (8 games) */}
        <section
          aria-label="Lọc bảng xếp hạng theo trò chơi"
          className="rounded-3xl border border-[#FCE7F3] bg-white p-4 shadow-[0_6px_20px_rgba(236,72,153,0.06)]"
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
                  ? 'border-[#EC4899] bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white shadow-xs'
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
                data-filter-kind={g.kind}
                aria-pressed={kindFilter === g.kind}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  kindFilter === g.kind
                    ? 'border-[#EC4899] bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white shadow-xs'
                    : 'border-[#FCE7F3] bg-[#FFFBFD] text-[#493B42] hover:bg-[#FFF1F2]'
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
            className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#F472B6]/60 bg-gradient-to-r from-[#FFF1F2] via-white to-[#FFF9FB] px-5 py-4 shadow-xs"
          >
            {data.me ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#EC4899] to-[#F472B6] text-sm font-black text-white shadow-xs">
                    #{data.me.rank}
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#9D174D]">
                      Vị trí của bạn · {selectedLabel}
                    </p>
                    <p className="text-sm font-black text-[#493B42]">
                      {data.me.totalScore.toLocaleString('vi-VN')} điểm · {data.me.gamesPlayed} ván hoàn thành
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs font-bold text-[#7A5969]">
                  {data.me.gapToNextRank !== null && data.me.gapToNextRank > 0 ? (
                    <span>
                      Còn{' '}
                      <strong className="text-[#EC4899]">
                        {data.me.gapToNextRank.toLocaleString('vi-VN')} điểm
                      </strong>{' '}
                      để vượt hạng kế trên
                    </span>
                  ) : (
                    <span className="text-emerald-700">Bạn đang dẫn đầu bảng tuần này!</span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-sm font-black text-[#493B42]">
                    Bạn chưa có điểm tuần này ({selectedLabel})
                  </p>
                  <p className="text-xs font-medium text-[#7A5969]">
                    Hoàn thành một ván chơi bất kỳ (Tự luyện, So tài hoặc Phòng bạn bè) để lên bảng xếp hạng!
                  </p>
                </div>
                <Link
                  href="/app?tab=games"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-4 text-xs font-extrabold text-white shadow-xs hover:from-[#DB2777] hover:to-[#EC4899]"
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
            className="flex items-center justify-center gap-2 rounded-3xl border border-[#FCE7F3] bg-white py-14 text-sm font-bold text-[#7A5969]"
          >
            <LoaderCircle className="h-5 w-5 animate-spin text-[#EC4899]" aria-hidden="true" />
            Đang tổng hợp bảng xếp hạng tuần…
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-8 text-center"
          >
            <AlertTriangle className="mx-auto h-8 w-8 text-rose-500" aria-hidden="true" />
            <p className="mt-2 text-sm font-bold text-[#493B42]">{error}</p>
          </div>
        ) : !data || data.rows.length === 0 ? (
          <section
            aria-label="Bảng xếp hạng trống"
            className="rounded-3xl border border-dashed border-[#FBCFE8] bg-white p-10 text-center"
          >
            <Trophy className="mx-auto h-10 w-10 text-amber-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-black text-[#493B42]">
              Chưa có ai ghi điểm tuần này ở mục {selectedLabel}
            </h2>
            <p className="mt-1 text-xs font-medium text-[#7A5969]">
              Hãy là người đầu tiên giữ vị trí #1 của tuần này!
            </p>
            <Link
              href="/app?tab=games"
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-5 text-xs font-extrabold text-white shadow-sm"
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
                    avatarUrl={resolveAvatarUrl(data.topThree[1].avatarPath, avatarUrls, failedAvatars)}
                    onAvatarError={() => markAvatarFailed(data.topThree[1]!.avatarPath)}
                  />
                )}
                {data.topThree[0] && (
                  <PodiumCard
                    row={data.topThree[0]}
                    place={1}
                    avatarUrl={resolveAvatarUrl(data.topThree[0].avatarPath, avatarUrls, failedAvatars)}
                    onAvatarError={() => markAvatarFailed(data.topThree[0]!.avatarPath)}
                  />
                )}
                {data.topThree[2] && (
                  <PodiumCard
                    row={data.topThree[2]}
                    place={3}
                    avatarUrl={resolveAvatarUrl(data.topThree[2].avatarPath, avatarUrls, failedAvatars)}
                    onAvatarError={() => markAvatarFailed(data.topThree[2]!.avatarPath)}
                  />
                )}
              </section>
            )}

            {/* Ranked Table */}
            <section
              aria-label="Bảng xếp hạng chi tiết"
              className="overflow-hidden rounded-3xl border border-[#FCE7F3] bg-white shadow-[0_8px_24px_rgba(236,72,153,0.06)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#FCE7F3] bg-[#FFF9FB] text-[11px] font-extrabold uppercase tracking-wide text-[#9D174D]">
                    <tr>
                      <th className="px-4 py-3">Hạng</th>
                      <th className="px-4 py-3">Người chơi</th>
                      <th className="px-4 py-3 text-right">Số ván</th>
                      <th className="px-4 py-3 text-right">Câu đúng</th>
                      <th className="px-4 py-3 text-right">Tổng điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FCE7F3]/70">
                    {data.rows.map((row) => (
                      <tr
                        key={row.userId}
                        className={row.isMe ? 'bg-[#FFF1F2]/75 font-extrabold' : 'hover:bg-[#FFFBFD]'}
                      >
                        <td className="px-4 py-3 font-black tabular-nums text-[#9D174D]">
                          #{row.rank}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <PlayerAvatarCircle
                              avatarUrl={resolveAvatarUrl(row.avatarPath, avatarUrls, failedAvatars)}
                              displayName={row.displayName}
                              sizeClassName="h-7 w-7 text-[11px]"
                              fallbackClassName={
                                row.isMe
                                  ? 'bg-gradient-to-br from-[#EC4899] to-[#F472B6]'
                                  : 'bg-gradient-to-br from-sky-500 to-indigo-500'
                              }
                              onImgError={() => markAvatarFailed(row.avatarPath)}
                            />
                            <span className="font-bold text-[#493B42]">
                              {row.isMe ? `${row.displayName} (Bạn)` : row.displayName}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#7A5969]">
                          {row.gamesPlayed}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#7A5969]">
                          {row.totalCorrect}
                        </td>
                        <td className="px-4 py-3 text-right font-black tabular-nums text-[#EC4899]">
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
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#9D174D] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Trang trước
                </button>
                <span className="text-xs font-bold tabular-nums text-[#7A5969]">
                  Trang {page + 1}/{totalPages} · {data.totalPlayers} người chơi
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
