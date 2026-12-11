'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Crown, Trophy, ArrowRight } from 'lucide-react';
import {
  getWeeklyLeaderboard,
  type WeeklyLeaderboardRow,
} from '@/features/games/server/leaderboard';
import { useAvatarUrls } from '@/features/games/hooks/useAvatarUrls';
import { PlayerAvatarCircle } from '@/features/games/components/PlayerAvatarCircle';

export const DashboardMiniLeaderboard: React.FC = () => {
  const [rows, setRows] = useState<WeeklyLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void getWeeklyLeaderboard({ kind: null, limit: 5, offset: 0 })
      .then((res) => {
        if (!active) return;
        setRows(res.rows.slice(0, 5));
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setRows([]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const { resolve: resolveAvatarUrl, markFailed: markAvatarFailed } = useAvatarUrls(
    rows.map((r) => r.avatarPath),
  );

  return (
    <section
      aria-label="Bảng xếp hạng tuần này"
      className="rounded-3xl border border-line bg-surface p-5 shadow-card"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <Trophy aria-hidden="true" className="size-4 text-accent-text" />
          Bảng xếp hạng
        </h2>
        <span className="rounded-full bg-tint px-2.5 py-0.5 text-[11px] font-bold text-accent-text">
          Tuần này
        </span>
      </div>

      {loading ? (
        <div className="mt-4 space-y-2.5" aria-busy="true">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center gap-2.5">
              <span className="size-6 rounded-full bg-tint animate-pulse" />
              <span className="size-8 rounded-full bg-tint animate-pulse" />
              <span className="h-3.5 flex-1 rounded bg-tint animate-pulse" />
              <span className="h-3.5 w-12 rounded bg-tint animate-pulse" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-4 rounded-2xl bg-canvas-2 p-4 text-center">
          <p className="text-xs font-semibold text-ink-2">
            Chưa có điểm tuần này. Chơi 1 ván Game để lên top đầu tiên!
          </p>
          <Link
            href="/app/games"
            className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-accent-text hover:underline"
          >
            Chơi Game ngay <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <ul className="mt-3.5 space-y-1.5">
          {rows.map((row) => {
            const rankBadgeClass =
              row.rank === 1
                ? 'bg-amber-400/20 text-amber-600 dark:text-amber-300'
                : row.rank === 2
                ? 'bg-slate-400/20 text-slate-600 dark:text-slate-300'
                : row.rank === 3
                ? 'bg-orange-400/20 text-orange-600 dark:text-orange-300'
                : 'text-ink-3';

            return (
              <li
                key={row.userId}
                className={`flex items-center gap-2.5 rounded-2xl px-2.5 py-2 transition-colors ${
                  row.isMe ? 'bg-tint ring-1 ring-accent/25' : 'hover:bg-canvas-2'
                }`}
              >
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${rankBadgeClass}`}
                >
                  {row.rank}
                </span>

                <PlayerAvatarCircle
                  avatarUrl={resolveAvatarUrl(row.avatarPath)}
                  displayName={row.displayName}
                  sizeClassName="size-8 text-[11px]"
                  fallbackClassName={
                    row.isMe
                      ? 'bg-accent'
                      : 'bg-gradient-to-br from-pink-400 to-rose-500'
                  }
                  onImgError={() => markAvatarFailed(row.avatarPath)}
                />

                <span className="min-w-0 flex-1 truncate text-xs font-bold text-ink">
                  {row.isMe ? `${row.displayName} (Bạn)` : row.displayName}
                  {row.rank === 1 && (
                    <Crown
                      aria-hidden="true"
                      className="ml-1 inline size-3.5 text-amber-500 align-[-2px]"
                    />
                  )}
                </span>

                <span className="shrink-0 text-xs font-extrabold tabular-nums text-accent-text">
                  {row.totalScore.toLocaleString('vi-VN')} XP
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3.5 border-t border-line pt-3">
        <Link
          href="/app/games/leaderboard"
          className="flex items-center justify-center gap-1.5 text-xs font-bold text-accent-text hover:underline"
        >
          <span>Xem bảng xếp hạng đầy đủ</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
};
