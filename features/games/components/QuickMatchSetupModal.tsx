'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Swords, X } from 'lucide-react';
import type { GameCatalogEntry } from '../config/gameCatalog';

export function QuickMatchSetupModal({
  game,
  onClose,
}: {
  game: GameCatalogEntry;
  onClose: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSelectLength = (length: number) => {
    onClose();
    router.push(`/app/games/match/${game.kind}?length=${length}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-match-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-[#FBCFE8] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="quick-match-title"
              className="flex items-center gap-2 text-lg font-black text-[#493B42]"
            >
              <Swords className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
              <span>So tài · {game.title}</span>
            </h2>
            <p className="mt-1 text-xs font-medium text-[#7A5969]">
              Chơi bao nhiêu {game.unitLabel}? Ghép với bạn chọn cùng số.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại ghép đối thủ"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-[#FFF1F2] hover:text-[#9D174D]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {game.lengths.map((opt) => {
            const isStandard = opt.length === game.standardLength;
            return (
              <button
                key={opt.length}
                type="button"
                onClick={() => handleSelectLength(opt.length)}
                className={`flex flex-col items-center justify-center rounded-2xl border px-4 py-4 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                  isStandard
                    ? 'border-[#EC4899] bg-gradient-to-br from-[#EC4899] to-[#F472B6] text-white shadow-[0_8px_20px_rgba(236,72,153,0.28)] hover:from-[#DB2777] hover:to-[#EC4899]'
                    : 'border-[#FCE7F3] bg-[#FFFBFD] text-[#493B42] hover:border-[#F9A8D4] hover:bg-[#FFF1F2]'
                }`}
              >
                <span className="text-xl font-black tabular-nums">{opt.length}</span>
                <span
                  className={`mt-0.5 text-[11px] font-semibold ${
                    isStandard ? 'text-white/90' : 'text-[#7A5969]'
                  }`}
                >
                  {game.unitLabel} · ~{opt.estimatedMinutes} phút
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
