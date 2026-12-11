'use client';

import React from 'react';
import {
  Check,
  Sparkles,
  FileSpreadsheet,
  Gamepad2,
  ClipboardCheck,
  BookOpen,
  Compass,
  X,
  Loader2,
  PartyPopper,
} from 'lucide-react';

interface OnboardingChecklistCardProps {
  hasVocabulary: boolean;
  hasStudied: boolean;
  hasPlayedGame: boolean;
  isSeedingStarterPack: boolean;
  onSeedStarterPack: () => void;
  onOpenAiExcelGuide: () => void;
  onStartFlashcard: () => void;
  onOpenToeicTests: () => void;
  onOpenGames: () => void;
  onStartTour: () => void;
  onDismiss: () => void;
}

export const OnboardingChecklistCard: React.FC<OnboardingChecklistCardProps> = ({
  hasVocabulary,
  hasStudied,
  hasPlayedGame,
  isSeedingStarterPack,
  onSeedStarterPack,
  onOpenAiExcelGuide,
  onStartFlashcard,
  onOpenToeicTests,
  onOpenGames,
  onStartTour,
  onDismiss,
}) => {
  const completedCount = [hasVocabulary, hasStudied, hasPlayedGame].filter(Boolean).length;
  const allCompleted = completedCount === 3;
  const progressPercent = Math.round((completedCount / 3) * 100);

  return (
    <section
      aria-label="Hướng dẫn bắt đầu nhanh"
      className="rounded-3xl border border-line bg-surface p-4 sm:p-5 shadow-card space-y-3.5"
    >
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-2.5 py-1 text-[11px] font-extrabold text-accent-text">
            {allCompleted ? (
              <>
                <PartyPopper className="size-3.5" />
                Hoàn tất
              </>
            ) : (
              <>
                <Compass className="size-3.5" />
                Nhiệm vụ tân thủ · {completedCount}/3
              </>
            )}
          </span>
          <h2 className="text-sm sm:text-base font-extrabold text-ink tracking-tight">
            {allCompleted
              ? 'Bạn đã nắm trọn vòng lặp học trên EasyTOEIC!'
              : '3 bước khởi đầu nhanh'}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onStartTour}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas-2 px-3 py-1 text-xs font-bold text-accent-text hover:bg-tint transition-colors cursor-pointer"
          >
            <Compass className="size-3.5" />
            <span>Xem Tour</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Ẩn hướng dẫn bắt đầu nhanh"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-ink-2 hover:bg-canvas-2 hover:text-ink transition-colors cursor-pointer"
          >
            <X className="size-3.5" />
            <span>Ẩn</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-tint overflow-hidden">
        <div
          className="h-full rounded-full bg-accent transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* 3 Compact Action Steps */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Step 1: Vocabulary */}
        <div
          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
            hasVocabulary
              ? 'border-ok-text/30 bg-ok-bg/40'
              : 'border-line bg-canvas'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                hasVocabulary
                  ? 'bg-ok-dot text-on-accent'
                  : 'bg-ink text-canvas'
              }`}
            >
              {hasVocabulary ? <Check className="w-3.5 h-3.5" /> : '1'}
            </span>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-extrabold text-ink">
                Có bộ từ vựng đầu tiên
              </h3>
              <p className="text-xs text-ink-2 leading-relaxed">
                {hasVocabulary
                  ? 'Kho từ của bạn đã sẵn sàng để ôn Flashcard và chơi Game.'
                  : 'Nạp nhanh 15 từ TOEIC mẫu trong 1 click hoặc dùng AI tạo file Excel từ ảnh/ghi chú của bạn.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {!hasVocabulary && (
              <button
                type="button"
                onClick={onSeedStarterPack}
                disabled={isSeedingStarterPack}
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-bold text-canvas hover:bg-ink/90 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSeedingStarterPack ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang nạp 15 từ...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-accent-text" />
                    <span>Dùng 15 từ TOEIC mẫu</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAiExcelGuide}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-accent-text hover:bg-tint transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-accent-text" />
              <span>Tạo Excel bằng AI</span>
            </button>
          </div>
        </div>

        {/* Step 2: Study Flashcard or TOEIC test */}
        <div
          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
            hasStudied
              ? 'border-ok-text/30 bg-ok-bg/40'
              : 'border-line bg-canvas'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                hasStudied
                  ? 'bg-ok-dot text-on-accent'
                  : 'bg-ink text-canvas'
              }`}
            >
              {hasStudied ? <Check className="w-3.5 h-3.5" /> : '2'}
            </span>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-extrabold text-ink">
                Học 1 lượt Flashcard hoặc Luyện đề
              </h3>
              <p className="text-xs text-ink-2 leading-relaxed">
                {hasStudied
                  ? 'Tuyệt vời! Bạn đã bắt đầu kích hoạt chuỗi Streak học tập.'
                  : 'Lật vài thẻ Flashcard SRS hoặc làm thử 1 đề ETS bấm giờ để bắt đầu chuỗi Streak.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onStartFlashcard}
              disabled={!hasVocabulary}
              title={!hasVocabulary ? 'Hãy hoàn thành Bước 1 để có từ học Flashcard' : undefined}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-bold text-on-accent hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Học Flashcards</span>
            </button>
            <button
              type="button"
              onClick={onOpenToeicTests}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-ink hover:bg-canvas-2 transition-colors cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-accent-text" />
              <span>Thử Luyện đề</span>
            </button>
          </div>
        </div>

        {/* Step 3: Try a Game */}
        <div
          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
            hasPlayedGame
              ? 'border-ok-text/30 bg-ok-bg/40'
              : 'border-line bg-canvas'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                hasPlayedGame
                  ? 'bg-ok-dot text-on-accent'
                  : 'bg-ink text-canvas'
              }`}
            >
              {hasPlayedGame ? <Check className="w-3.5 h-3.5" /> : '3'}
            </span>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-extrabold text-ink">
                Khám phá khu Game phản xạ
              </h3>
              <p className="text-xs text-ink-2 leading-relaxed">
                {hasPlayedGame
                  ? 'Bạn đã khám phá Khu Game TOEIC — thử đấu bạn bè và leo top tuần nhé!'
                  : 'Ôn lại qua 8 mini-game (Trắc nghiệm, Nối từ, Word Blast, Nghe chép...) và lên bảng xếp hạng.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenGames}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-tint px-3 py-2 text-xs font-bold text-accent-text hover:bg-tint-2 transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-accent-text" />
              <span>Vào Khu Game →</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
