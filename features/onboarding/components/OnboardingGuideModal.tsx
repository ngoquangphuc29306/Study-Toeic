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
  Download,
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

  const handleDownloadSampleExcel = async () => {
    try {
      const { downloadExcelTemplate } = await import('@/lib/excelUtils');
      downloadExcelTemplate();
    } catch (error) {
      console.error('Download sample template error:', error);
    }
  };

  return (
    <dialog aria-labelledby="onboarding-guide-title" ref={dialogRef} onCancel={() => onClose()} style={{ margin: 0, maxWidth: 'none', maxHeight: 'none', width: '100vw', height: '100dvh', overscrollBehavior: 'contain' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[90dvh] rounded-3xl border border-line bg-surface shadow-[0_24px_64px_rgba(45,27,36,0.22)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-line bg-canvas space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-accent-text">
                Trợ giúp nhanh · EasyTOEIC
              </p>
              <h2
                id="onboarding-guide-title"
                className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight mt-0.5"
              >
                Hướng dẫn sử dụng & Nhập từ bằng AI
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hướng dẫn"
              className="p-2 rounded-full bg-tint text-ink-2 hover:text-accent-text hover:bg-tint-2 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 2 Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Mục hướng dẫn"
            className="inline-flex rounded-2xl bg-tint p-1 border border-line gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'roadmap'}
              onClick={() => setActiveTab('roadmap')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'roadmap'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <Compass className="w-4 h-4 text-accent-text" />
              <span>Lộ trình 3 bước</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ai-excel'}
              onClick={() => setActiveTab('ai-excel')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'ai-excel'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-accent-text" />
              <span>Tạo Excel bằng AI</span>
              <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-extrabold text-on-accent leading-none">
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
                <div className="rounded-2xl border border-line bg-canvas p-4 space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-tint text-accent-text flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-accent-text">
                    Bước 1 · Nạp từ
                  </p>
                  <h3 className="text-sm font-extrabold text-ink">
                    Xây kho từ cá nhân nhanh
                  </h3>
                  <p className="text-xs text-ink-2 leading-relaxed">
                    Dùng sẵn bộ 15 từ TOEIC mẫu, nhập file Excel do ChatGPT/Gemini tạo, hoặc lưu từ mới trực tiếp khi làm đề ETS.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-canvas p-4 space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-tint text-accent-text flex items-center justify-center">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-accent-text">
                    Bước 2 · Nhớ lâu
                  </p>
                  <h3 className="text-sm font-extrabold text-ink">
                    Flashcards SRS & Đề ETS
                  </h3>
                  <p className="text-xs text-ink-2 leading-relaxed">
                    Thuật toán SRS nhắc ôn đúng lúc sắp quên. Kết hợp tab <strong>Luyện đề</strong> và <strong>Từ đồng nghĩa</strong> để ăn trọn Part 5–7.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-canvas p-4 space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-tint text-accent-text flex items-center justify-center">
                    <Gamepad2 className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-accent-text">
                    Bước 3 · Phản xạ
                  </p>
                  <h3 className="text-sm font-extrabold text-ink">
                    8 Game & Bảng xếp hạng
                  </h3>
                  <p className="text-xs text-ink-2 leading-relaxed">
                    Luyện phản xạ nghe – ghép câu – collocation qua 8 trò chơi, mời bạn bè vào phòng 2–8 người và leo top tuần.
                  </p>
                </div>
              </div>

              {/* Streak & Freeze callout */}
              <div className="rounded-2xl border border-line bg-tint/70 text-ink p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-bg text-sky-fg flex items-center justify-center shrink-0 mt-0.5">
                    <Snowflake className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-ink">
                      Chuỗi Streak & Tự động Freeze giữ chuỗi
                    </p>
                    <p className="text-xs text-ink-2 leading-relaxed">
                      Mỗi tài khoản có sẵn <strong className="text-ink">1 Freeze</strong> (tối đa 3, thưởng thêm +1 mỗi mốc 7 ngày streak). Nếu lỡ bận 1 ngày, Freeze sẽ tự động bảo vệ chuỗi của bạn!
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
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-extrabold text-on-accent hover:bg-accent-hover transition-colors cursor-pointer"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Chạy lại Tour 4 bước</span>
                  </button>
                )}
              </div>

              {/* Quick actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('ai-excel')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-accent-text hover:underline cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-extrabold text-on-accent shadow-sm hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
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
                <div className="rounded-2xl border border-line bg-canvas-2 p-3.5 space-y-1">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[11px] font-extrabold text-canvas">
                    1
                  </span>
                  <p className="text-xs font-extrabold text-ink">Sao chép Prompt chuẩn</p>
                  <p className="text-[11px] text-ink-2 leading-relaxed">
                    Bấm nút <strong>Sao chép Prompt</strong> ở khung bên dưới (đã khớp 100% 9 cột của EasyTOEIC).
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-canvas-2 p-3.5 space-y-1">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[11px] font-extrabold text-canvas">
                    2
                  </span>
                  <p className="text-xs font-extrabold text-ink">Dán vào ChatGPT / Gemini</p>
                  <p className="text-[11px] text-ink-2 leading-relaxed">
                    Dán danh sách từ hoặc đính kèm ảnh chụp vở/sách TOEIC rồi gửi để AI xuất file <code className="font-bold text-accent-text">.xlsx</code>.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-canvas-2 p-3.5 space-y-1">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[11px] font-extrabold text-canvas">
                    3
                  </span>
                  <p className="text-xs font-extrabold text-ink">Tải về & Nhập vào app</p>
                  <p className="text-[11px] text-ink-2 leading-relaxed">
                    Bấm <strong>Mở Nhập Excel ngay</strong> bên dưới, chọn file vừa tải là toàn bộ từ vào kho tức thì.
                  </p>
                </div>
              </div>

              {/* Prompt Card */}
              <div className="rounded-2xl border border-line overflow-hidden shadow-xs">
                <div className="bg-tint/80 border-b border-line px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-ink">
                    <Sparkles className="w-4 h-4 text-accent-text shrink-0" />
                    <span>Prompt xuất Excel chuẩn EasyTOEIC (Sheet: VocabTemplate · 9 cột)</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                      copied
                        ? 'bg-ok-dot text-on-accent'
                        : 'bg-accent hover:bg-accent-hover text-on-accent'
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

                <pre className="p-4 bg-canvas text-xs sm:text-[13px] leading-relaxed text-ink whitespace-pre-wrap font-sans max-h-56 overflow-y-auto select-all">
                  {AI_EXCEL_PROMPT}
                </pre>

                {/* Compact 9-column schema preview */}
                <div className="border-t border-line bg-canvas-2 px-4 py-2.5 overflow-x-auto">
                  <div className="flex items-center gap-1.5 min-w-max text-[11px] font-semibold text-ink-2">
                    <span className="font-extrabold text-accent-text mr-1">9 cột:</span>
                    {['Từ vựng', 'IPA-UK', 'IPA-US', 'Meaning', 'example', 'example_vi', 'từ đồng nghĩa', 'cụm từ', 'Loại từ'].map((col) => (
                      <span
                        key={col}
                        className="rounded-lg border border-line bg-surface px-2 py-0.5 text-ink"
                      >
                        {col}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Row: Open ChatGPT / Gemini + Sample Template + Import Excel */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://chatgpt.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:bg-canvas-2 transition-colors"
                  >
                    <span>Mở ChatGPT</span>
                    <ExternalLink className="w-3.5 h-3.5 text-ink-2" />
                  </a>
                  <a
                    href="https://gemini.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:bg-canvas-2 transition-colors"
                  >
                    <span>Mở Gemini</span>
                    <ExternalLink className="w-3.5 h-3.5 text-ink-2" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleDownloadSampleExcel()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-accent-text hover:bg-tint transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tải file mẫu (.xlsx)</span>
                  </button>
                </div>

                {onOpenExcelImport && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenExcelImport();
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-extrabold text-on-accent shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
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
