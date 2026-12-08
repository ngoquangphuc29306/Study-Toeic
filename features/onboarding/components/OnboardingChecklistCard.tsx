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
      className="rounded-3xl border border-[#FBCFE8] bg-white p-5 sm:p-6 shadow-[0_10px_28px_rgba(236,72,153,0.07)] space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] border border-[#FBCFE8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9D174D]">
              {allCompleted ? (
                <>
                  <PartyPopper className="w-3.5 h-3.5 text-[#EC4899]" />
                  Hoàn tất làm quen
                </>
              ) : (
                <>
                  <Compass className="w-3.5 h-3.5 text-[#EC4899]" />
                  Bắt đầu nhanh · {completedCount}/3
                </>
              )}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#2D1B24] tracking-tight">
            {allCompleted
              ? 'Bạn đã nắm trọn vòng lặp học trên EasyTOEIC!'
              : '3 bước để bắt đầu học TOEIC hiệu quả ngay hôm nay'}
          </h2>
          <p className="text-xs sm:text-sm text-[#6B5560]">
            {allCompleted
              ? 'Tiếp tục duy trì chuỗi Streak mỗi ngày hoặc mở lại hướng dẫn bất cứ lúc nào trong menu Avatar.'
              : 'Hoàn thành nhanh 3 bước dưới đây để có bộ từ đầu tiên, kích hoạt Streak và thử Khu Game phản xạ.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onStartTour}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFF7FA] px-3 py-1.5 text-xs font-bold text-[#9D174D] hover:bg-[#FFF1F2] transition-colors cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Xem Tour</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Ẩn hướng dẫn bắt đầu nhanh"
            className="inline-flex items-center gap-1 rounded-xl border border-transparent px-2.5 py-1.5 text-xs font-semibold text-[#7D6671] hover:bg-[#FFF5F9] hover:text-[#2D1B24] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Ẩn</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-[#FCE7F3] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#EC4899] to-[#F472B6] transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* 3 Action Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        {/* Step 1: Vocabulary */}
        <div
          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
            hasVocabulary
              ? 'border-emerald-200 bg-emerald-50/40'
              : 'border-[#FCE7F3] bg-[#FFFBFD]'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                hasVocabulary
                  ? 'bg-emerald-500 text-white'
                  : 'bg-[#2D1B24] text-white'
              }`}
            >
              {hasVocabulary ? <Check className="w-3.5 h-3.5" /> : '1'}
            </span>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-extrabold text-[#2D1B24]">
                Có bộ từ vựng đầu tiên
              </h3>
              <p className="text-xs text-[#6B5560] leading-relaxed">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D1B24] px-3 py-2 text-xs font-bold text-white hover:bg-[#3F2633] transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSeedingStarterPack ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang nạp 15 từ...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#F472B6]" />
                    <span>Dùng 15 từ TOEIC mẫu</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAiExcelGuide}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 py-2 text-xs font-bold text-[#9D174D] hover:bg-[#FFF1F2] transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#EC4899]" />
              <span>Tạo Excel bằng AI</span>
            </button>
          </div>
        </div>

        {/* Step 2: Study Flashcard or TOEIC test */}
        <div
          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
            hasStudied
              ? 'border-emerald-200 bg-emerald-50/40'
              : 'border-[#FCE7F3] bg-[#FFFBFD]'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                hasStudied
                  ? 'bg-emerald-500 text-white'
                  : 'bg-[#2D1B24] text-white'
              }`}
            >
              {hasStudied ? <Check className="w-3.5 h-3.5" /> : '2'}
            </span>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-extrabold text-[#2D1B24]">
                Học 1 lượt Flashcard hoặc Luyện đề
              </h3>
              <p className="text-xs text-[#6B5560] leading-relaxed">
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-3 py-2 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Học Flashcards</span>
            </button>
            <button
              type="button"
              onClick={onOpenToeicTests}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 py-2 text-xs font-bold text-[#2D1B24] hover:bg-[#FFF7FA] transition-colors cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-[#EC4899]" />
              <span>Thử Luyện đề</span>
            </button>
          </div>
        </div>

        {/* Step 3: Try a Game */}
        <div
          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
            hasPlayedGame
              ? 'border-emerald-200 bg-emerald-50/40'
              : 'border-[#FCE7F3] bg-[#FFFBFD]'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                hasPlayedGame
                  ? 'bg-emerald-500 text-white'
                  : 'bg-[#2D1B24] text-white'
              }`}
            >
              {hasPlayedGame ? <Check className="w-3.5 h-3.5" /> : '3'}
            </span>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-extrabold text-[#2D1B24]">
                Khám phá khu Game phản xạ
              </h3>
              <p className="text-xs text-[#6B5560] leading-relaxed">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-2 text-xs font-bold text-[#9D174D] hover:bg-[#FCE7F3] transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-[#EC4899]" />
              <span>Vào Khu Game →</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
