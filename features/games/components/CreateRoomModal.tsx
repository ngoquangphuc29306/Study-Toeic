'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookA,
  ChevronRight,
  CloudRain,
  Crosshair,
  Headphones,
  Link2,
  LoaderCircle,
  PenLine,
  Puzzle,
  Sparkles,
  X,
} from 'lucide-react';
import { GAME_CATALOG, type GameCatalogEntry, type GameKind } from '../config/gameCatalog';
import { createFriendRoom } from '../server/rooms';

function RoomGameIcon({ kind }: { kind: GameKind }) {
  const cls = 'h-4 w-4';
  switch (kind) {
    case 'grammar':
      return <PenLine className={cls} aria-hidden="true" />;
    case 'dictation':
      return <Headphones className={cls} aria-hidden="true" />;
    case 'blast':
      return <Crosshair className={cls} aria-hidden="true" />;
    case 'quiz':
      return <BookA className={cls} aria-hidden="true" />;
    case 'rain':
      return <CloudRain className={cls} aria-hidden="true" />;
    case 'matching':
      return <Link2 className={cls} aria-hidden="true" />;
    case 'collocation':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'sentence':
      return <Puzzle className={cls} aria-hidden="true" />;
  }
}

export function CreateRoomModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [selected, setSelected] = useState<GameCatalogEntry>(GAME_CATALOG[0]!);
  const [length, setLength] = useState<number>(GAME_CATALOG[0]!.standardLength);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !creating) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [creating, onClose]);

  const handleSelectGame = (entry: GameCatalogEntry) => {
    setSelected(entry);
    setLength(entry.standardLength);
    setError(null);
  };

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    setError(null);
    try {
      const lobby = await createFriendRoom(selected.kind, length);
      if (!lobby.code) {
        throw new Error('Máy chủ không trả về mã phòng.');
      }
      onClose();
      router.push(`/app/games/room/${lobby.code}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tạo phòng chơi lúc này.');
      setCreating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-room-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !creating) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl border border-line bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="create-room-title" className="text-lg font-black text-ink">
              Tạo phòng chơi
            </h2>
            <p className="mt-1 text-xs font-medium text-ink-2">
              Chọn trò. Bạn sẽ có mã mời, link và QR để gửi bạn bè; đủ người thì bấm bắt đầu.
            </p>
          </div>
          <button
            type="button"
            disabled={creating}
            onClick={onClose}
            aria-label="Đóng hộp thoại tạo phòng"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-ink-3 transition hover:bg-tint hover:text-accent-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 8-Game Picker Grid (Ảnh 4) */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {GAME_CATALOG.map((entry) => {
            const isSelected = entry.kind === selected.kind;
            return (
              <button
                key={entry.kind}
                type="button"
                disabled={creating}
                onClick={() => handleSelectGame(entry)}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isSelected
                    ? 'border-accent bg-tint shadow-[0_0_0_2px_rgba(236,72,153,0.16)]'
                    : 'border-line bg-canvas hover:border-accent/50 hover:bg-canvas-2'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${entry.accentBg} ${entry.accentText} ${entry.accentBorder}`}
                  >
                    <RoomGameIcon kind={entry.kind} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-ink">{entry.title}</p>
                    <p className="text-[11px] font-semibold text-ink-2">
                      {entry.standardLength} {entry.unitLabel}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className={`h-4 w-4 shrink-0 ${
                    isSelected ? 'text-accent-text' : 'text-ink-3'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        {/* Length Picker (4 options for the chosen game) */}
        <div className="mt-4 rounded-2xl border border-line bg-canvas-2 p-3">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-accent-text">
            Số {selected.unitLabel} · {selected.title}
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {selected.lengths.map((opt) => {
              const active = opt.length === length;
              return (
                <button
                  key={opt.length}
                  type="button"
                  disabled={creating}
                  onClick={() => setLength(opt.length)}
                  className={`rounded-xl border py-2 text-center text-xs font-extrabold tabular-nums transition ${
                    active
                      ? 'border-accent bg-accent text-on-accent shadow-xs'
                      : 'border-line bg-surface text-ink hover:bg-tint'
                  }`}
                >
                  {opt.length}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-rose-fg/30 bg-rose-bg px-3 py-2 text-xs font-bold text-rose-fg"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={creating}
            onClick={onClose}
            className="min-h-10 rounded-xl border border-line bg-surface px-4 text-xs font-bold text-ink-2 hover:bg-canvas-2"
          >
            Huỷ
          </button>
          <button
            type="button"
            disabled={creating}
            onClick={() => void handleCreate()}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-5 text-xs font-extrabold text-on-accent shadow-sm hover:bg-accent disabled:opacity-60"
          >
            {creating && <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Tạo phòng ngay
          </button>
        </div>
      </div>
    </div>
  );
}
