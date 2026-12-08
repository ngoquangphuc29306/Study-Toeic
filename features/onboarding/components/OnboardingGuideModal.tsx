'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Compass,
  FileSpreadsheet,
  Copy,
  Check,
  ExternalLink,
  Upload,
  Sparkles,
  BookOpen,
  Gamepad2,
  Snowflake,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { AI_EXCEL_PROMPT } from '../data/aiExcelPrompt';

export type GuideModalTab = 'roadmap' | 'ai-excel';

interface OnboardingGuideModalProps {
  isOpen: boolean;
  initialTab?: GuideModalTab;
  hasVocabulary?: boolean;
  isSeedingStarterPack?: boolean;
  onClose: () => void;
  onStartTour?: () => void;
  onOpenExcelImport?: () => void;
  onSeedStarterPack?: () => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }
  return false;
}

export const OnboardingGuideModal: React.FC<OnboardingGuideModalProps> = ({
  isOpen,
  initialTab = 'roadmap',
  hasVocabulary = false,
  isSeedingStarterPack = false,
  onClose,
  onStartTour,
  onOpenExcelImport,
  onSeedStarterPack,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  const [activeTab, setActiveTab] = useState<GuideModalTab>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState<GuideModalTab>(initialTab);
  const [prevIsOpen, setPrevIsOpen] = useState<boolean>(isOpen);
  const [copied, setCopied] = useState(false);

  // Sync tab cleanly when modal re-opens with a requested tab
  if (isOpen !== prevIsOpen || initialTab !== prevInitialTab) {
    setPrevIsOpen(isOpen);
    setPrevInitialTab(initialTab);
    if (isOpen) {
      setActiveTab(initialTab);
      setCopied(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!isOpen) return null;

  const handleCopyPrompt = async () => {
    const ok = await copyTextToClipboard(AI_EXCEL_PROMPT);
    if (ok) {
      setCopied(true);
    }
  };

  return (
    <dialog aria-labelledby="onboarding-guide-title" ref={dialogRef} onCancel={() => onClose()} style={{ margin: 0, maxWidth: 'none', maxHeight: 'none', width: '100vw', height: '100dvh', overscrollBehavior: 'contain' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#2D1B24]/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[90dvh] rounded-3xl border border-[#FBCFE8] bg-white shadow-[0_24px_64px_rgba(45,27,36,0.22)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-[#FCE7F3] bg-[#FFFBFD] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#DB2777]">
                Trợ giúp nhanh · EasyTOEIC
              </p>
              <h2
                id="onboarding-guide-title"
                className="text-xl sm:text-2xl font-extrabold text-[#2D1B24] tracking-tight mt-0.5"
              >
                Hướng dẫn sử dụng & Nhập từ bằng AI
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hướng dẫn"
              className="p-2 rounded-full bg-[#FFF1F2] text-[#7D6671] hover:text-[#DB2777] hover:bg-[#FCE7F3] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 2 Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Mục hướng dẫn"
            className="inline-flex rounded-2xl bg-[#FFF1F2] p-1 border border-[#FCE7F3] gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'roadmap'}
              onClick={() => setActiveTab('roadmap')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'roadmap'
                  ? 'bg-white text-[#2D1B24] shadow-xs'
                  : 'text-[#7D6671] hover:text-[#2D1B24]'
              }`}
            >
              <Compass className="w-4 h-4 text-[#EC4899]" />
              <span>Lộ trình 3 bước</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ai-excel'}
              onClick={() => setActiveTab('ai-excel')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'ai-excel'
                  ? 'bg-white text-[#2D1B24] shadow-xs'
                  : 'text-[#7D6671] hover:text-[#2D1B24]'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-[#EC4899]" />
              <span>Tạo Excel bằng AI</span>
              <span className="rounded-full bg-[#EC4899] px-1.5 py-0.5 text-[10px] font-extrabold text-white leading-none">
                Prompt
              </span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 space-y-5">
          {activeTab === 'roadmap' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFFBFD] p-4 space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF1F2] text-[#EC4899] flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#DB2777]">
                    Bước 1 · Nạp từ
                  </p>
                  <h3 className="text-sm font-extrabold text-[#2D1B24]">
                    Xây kho từ cá nhân nhanh
                  </h3>
                  <p className="text-xs text-[#6B5560] leading-relaxed">
                    Dùng sẵn bộ 15 từ TOEIC mẫu, nhập file Excel do ChatGPT/Gemini tạo, hoặc lưu từ mới trực tiếp khi làm đề ETS.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFFBFD] p-4 space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF1F2] text-[#EC4899] flex items-center justify-center">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#DB2777]">
                    Bước 2 · Nhớ lâu
                  </p>
                  <h3 className="text-sm font-extrabold text-[#2D1B24]">
                    Flashcards SRS & Đề ETS
                  </h3>
                  <p className="text-xs text-[#6B5560] leading-relaxed">
                    Thuật toán SRS nhắc ôn đúng lúc sắp quên. Kết hợp tab <strong>Luyện đề</strong> và <strong>Từ đồng nghĩa</strong> để ăn trọn Part 5–7.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFFBFD] p-4 space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF1F2] text-[#EC4899] flex items-center justify-center">
                    <Gamepad2 className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#DB2777]">
                    Bước 3 · Phản xạ
                  </p>
                  <h3 className="text-sm font-extrabold text-[#2D1B24]">
                    8 Game & Bảng xếp hạng
                  </h3>
                  <p className="text-xs text-[#6B5560] leading-relaxed">
                    Luyện phản xạ nghe – ghép câu – collocation qua 8 trò chơi, mời bạn bè vào phòng 2–8 người và leo top tuần.
                  </p>
                </div>
              </div>

              {/* Streak & Freeze callout */}
              <div className="rounded-2xl bg-[#2D1B24] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-400/20 text-sky-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Snowflake className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold">
                      Chuỗi Streak & Tự động Freeze giữ chuỗi
                    </p>
                    <p className="text-xs text-pink-100/80 leading-relaxed">
                      Mỗi tài khoản có sẵn <strong>1 Freeze</strong> (tối đa 3, thưởng thêm +1 mỗi mốc 7 ngày streak). Nếu lỡ bận 1 ngày, Freeze sẽ tự động bảo vệ chuỗi của bạn!
                    </p>
                  </div>
                </div>

                {onStartTour && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartTour();
                    }}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#2D1B24] hover:bg-pink-50 transition-colors cursor-pointer"
                  >
                    <Compass className="w-4 h-4 text-[#EC4899]" />
                    <span>Chạy lại Tour 4 bước</span>
                  </button>
                )}
              </div>

              {/* Quick actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('ai-excel')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#DB2777] hover:underline cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Xem cách tạo file Excel từ vựng bằng ChatGPT / Gemini</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {!hasVocabulary && onSeedStarterPack && (
                  <button
                    type="button"
                    onClick={onSeedStarterPack}
                    disabled={isSeedingStarterPack}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
                  >
                    {isSeedingStarterPack ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang nạp 15 từ...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Nạp ngay 15 từ TOEIC mẫu</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {/* 3-Step AI Excel Flow */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFF7FA] p-3.5 space-y-1">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2D1B24] text-[11px] font-extrabold text-white">
                    1
                  </span>
                  <p className="text-xs font-extrabold text-[#2D1B24]">Sao chép Prompt chuẩn</p>
                  <p className="text-[11px] text-[#6B5560] leading-relaxed">
                    Bấm nút <strong>Sao chép Prompt</strong> ở khung bên dưới (đã khớp 100% 9 cột của EasyTOEIC).
                  </p>
                </div>

                <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFF7FA] p-3.5 space-y-1">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2D1B24] text-[11px] font-extrabold text-white">
                    2
                  </span>
                  <p className="text-xs font-extrabold text-[#2D1B24]">Dán vào ChatGPT / Gemini</p>
                  <p className="text-[11px] text-[#6B5560] leading-relaxed">
                    Dán danh sách từ hoặc đính kèm ảnh chụp vở/sách TOEIC rồi gửi để AI xuất file <code className="font-bold text-[#DB2777]">.xlsx</code>.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFF7FA] p-3.5 space-y-1">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2D1B24] text-[11px] font-extrabold text-white">
                    3
                  </span>
                  <p className="text-xs font-extrabold text-[#2D1B24]">Tải về & Nhập vào app</p>
                  <p className="text-[11px] text-[#6B5560] leading-relaxed">
                    Bấm <strong>Mở Nhập Excel ngay</strong> bên dưới, chọn file vừa tải là toàn bộ từ vào kho tức thì.
                  </p>
                </div>
              </div>

              {/* Prompt Card */}
              <div className="rounded-2xl border border-[#FBCFE8] overflow-hidden shadow-xs">
                <div className="bg-[#2D1B24] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-pink-100">
                    <Sparkles className="w-4 h-4 text-[#F472B6] shrink-0" />
                    <span>Prompt xuất Excel chuẩn EasyTOEIC (Sheet: VocabTemplate · 9 cột)</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                      copied
                        ? 'bg-emerald-500 text-white'
                        : 'bg-[#EC4899] hover:bg-[#DB2777] text-white'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Đã sao chép!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Sao chép Prompt</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="p-4 bg-[#FFFBFD] text-xs sm:text-[13px] leading-relaxed text-[#2D1B24] whitespace-pre-wrap font-sans max-h-60 overflow-y-auto select-all">
                  {AI_EXCEL_PROMPT}
                </pre>
              </div>

              {/* Action Row: Open ChatGPT / Gemini + Import Excel */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://chatgpt.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-white px-3.5 py-2 text-xs font-bold text-[#2D1B24] hover:bg-[#FFF7FA] transition-colors"
                  >
                    <span>Mở ChatGPT</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#7D6671]" />
                  </a>
                  <a
                    href="https://gemini.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-white px-3.5 py-2 text-xs font-bold text-[#2D1B24] hover:bg-[#FFF7FA] transition-colors"
                  >
                    <span>Mở Gemini</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#7D6671]" />
                  </a>
                </div>

                {onOpenExcelImport && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenExcelImport();
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Mở Nhập Excel ngay</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
};
