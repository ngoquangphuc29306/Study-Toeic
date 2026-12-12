'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  BookMarked,
  BookOpen,
  FileCheck2,
  Flower2,
  Gamepad2,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Users,
  X,
} from 'lucide-react';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isKnowledge?: boolean;
}

const EASYTOEIC_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'flashcard', label: 'Flashcard', icon: Layers },
  { id: 'practice', label: 'Luyện đề TOEIC', icon: FileCheck2 },
  { id: 'synonyms', label: 'Luyện từ đồng nghĩa', icon: ArrowLeftRight },
  { id: 'vocabulary', label: 'Quản lý từ vựng', icon: BookMarked },
  { id: 'games', label: 'Game học tiếng Anh', icon: Gamepad2 },
  { id: 'knowledge', label: 'Kiến thức TOEIC', icon: BookOpen, isKnowledge: true },
  { id: 'community', label: 'Tiến độ & cộng đồng', icon: Users },
];

interface AppShellProps {
  children: React.ReactNode;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigateKnowledgeHome: () => void;
  onSimulateLoading: () => void;
  onSimulateSyncError: () => void;
  onClearContinueReading: () => void;
  onClearFavorites: () => void;
  onResetDemoData: () => void;
}

export default function AppShell({
  children,
  theme,
  onToggleTheme,
  onNavigateKnowledgeHome,
  onSimulateLoading,
  onSimulateSyncError,
  onClearContinueReading,
  onClearFavorites,
  onResetDemoData,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scopeNotice, setScopeNotice] = useState<string | null>(null);
  const [simMenuOpen, setSimMenuOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen]);

  const handleNavClick = (item: NavItem) => {
    setDrawerOpen(false);
    if (item.isKnowledge) {
      setScopeNotice(null);
      onNavigateKnowledgeHome();
    } else {
      setScopeNotice(
        `Mục “${item.label}” thuộc hệ thống EasyTOEIC hiện tại. Prototype này tập trung kiểm chứng riêng trải nghiệm khu vực Kiến thức TOEIC.`
      );
    }
  };

  const renderSidebarInner = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-[#EAE3DC] dark:border-[#2C2724]">
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              setScopeNotice(null);
              onNavigateKnowledgeHome();
            }}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] rounded-lg px-1 py-0.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FDF2F5] text-[#C84B6E] border border-[#F2D5DF] dark:bg-[#2F1E25] dark:text-[#EC8BA8] dark:border-[#4B2C38]">
              <Flower2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight text-[#1F1B18] dark:text-[#F3EFEA] whitespace-nowrap">
              EasyTOEIC
            </span>
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Đóng menu điều hướng"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C544E] hover:bg-[#EFEAE5] dark:text-[#A89F98] dark:hover:bg-[#2A2522] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation links */}
        <nav aria-label="Điều hướng chính EasyTOEIC" className="px-3 py-4 space-y-1">
          {EASYTOEIC_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = Boolean(item.isKnowledge);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] ${
                  active
                    ? 'bg-[#FDF2F5] text-[#A93556] font-semibold border border-[#F1D5DF] dark:bg-[#2F1E25] dark:text-[#F49BB4] dark:border-[#4D2C39]'
                    : 'text-[#524A44] hover:bg-[#EFEAE4] hover:text-[#1F1B18] border border-transparent dark:text-[#A89F98] dark:hover:bg-[#26221F] dark:hover:text-[#F3EFEA]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? 'text-[#C84B6E] dark:text-[#F08DAA]'
                      : 'text-[#7C736B] dark:text-[#8E857E]'
                  }`}
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer learner account + utility controls */}
      <div className="border-t border-[#EAE3DC] dark:border-[#2C2724] p-3 pb-5 space-y-2.5">
        {/* Logged-in user profile */}
        <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F6E1E8] text-xs font-semibold text-[#8E2947] border border-[#ECC8D4] dark:bg-[#3A232C] dark:text-[#F7B2C6] dark:border-[#593443]"
          >
            MA
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#1F1B18] dark:text-[#F3EFEA]">
              Minh Anh
            </p>
            <p className="truncate text-xs text-[#6B625B] dark:text-[#9A918A]">
              Mục tiêu 750+ TOEIC
            </p>
          </div>
        </div>

        {/* Light / Dark mode toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          className="flex w-full items-center justify-between rounded-lg border border-[#EAE3DC] bg-white px-3 py-2 text-xs font-medium text-[#3D3631] transition-colors hover:bg-[#F5F1EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#302B28] dark:bg-[#231F1D] dark:text-[#E7E1DB] dark:hover:bg-[#2C2724]"
        >
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-[#E87A9A]" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#C84B6E]" aria-hidden="true" />
            )}
            {theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
          </span>
          <span className="text-[11px] text-[#7D746D] dark:text-[#9A918A]">
            {theme === 'dark' ? 'Đang bật tối' : 'Đang bật sáng'}
          </span>
        </button>

        {/* Prototype state testing disclosure */}
        <div className="rounded-lg border border-[#EAE3DC] bg-[#FAF8F6] dark:border-[#2E2926] dark:bg-[#171514]">
          <button
            type="button"
            onClick={() => setSimMenuOpen((prev) => !prev)}
            aria-expanded={simMenuOpen}
            className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-[#5C544E] hover:text-[#1F1B18] dark:text-[#A89F98] dark:hover:text-[#F3EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] rounded-lg"
          >
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Mô phỏng trạng thái
            </span>
            <span className="text-[11px] text-[#8A8078]">{simMenuOpen ? 'Ẩn' : 'Mở'}</span>
          </button>

          {simMenuOpen && (
            <div className="border-t border-[#EAE3DC] dark:border-[#2E2926] p-2 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onSimulateLoading();
                }}
                className="w-full rounded-md px-2.5 py-1.5 text-left text-xs text-[#4A433D] hover:bg-[#EFEAE4] dark:text-[#C5BDB6] dark:hover:bg-[#26221F]"
              >
                Xem trạng thái đang tải
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onSimulateSyncError();
                }}
                className="w-full rounded-md px-2.5 py-1.5 text-left text-xs text-[#4A433D] hover:bg-[#EFEAE4] dark:text-[#C5BDB6] dark:hover:bg-[#26221F]"
              >
                Giả lập lỗi chưa đồng bộ
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onClearContinueReading();
                }}
                className="w-full rounded-md px-2.5 py-1.5 text-left text-xs text-[#4A433D] hover:bg-[#EFEAE4] dark:text-[#C5BDB6] dark:hover:bg-[#26221F]"
              >
                Trống mục Đọc tiếp
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onClearFavorites();
                }}
                className="w-full rounded-md px-2.5 py-1.5 text-left text-xs text-[#4A433D] hover:bg-[#EFEAE4] dark:text-[#C5BDB6] dark:hover:bg-[#26221F]"
              >
                Trống danh sách Yêu thích
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onResetDemoData();
                }}
                className="flex w-full items-center gap-1.5 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#A93556] hover:bg-[#FDF2F5] dark:text-[#F49BB4] dark:hover:bg-[#2F1E25]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Khôi phục dữ liệu mẫu
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F6] text-[#1F1B18] dark:bg-[#161413] dark:text-[#F3EFEA]">
      {/* Mobile Header (< lg) — kept compact (56px, well under 15% mobile height cap) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#EAE3DC] bg-[#FAF8F6]/95 px-4 backdrop-blur-sm lg:hidden dark:border-[#2C2724] dark:bg-[#161413]/95">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Mở menu điều hướng"
            aria-expanded={drawerOpen}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#3D3631] hover:bg-[#EFEAE4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:text-[#E7E1DB] dark:hover:bg-[#26221F]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setScopeNotice(null);
              onNavigateKnowledgeHome();
            }}
            className="flex items-center gap-2 text-base font-bold tracking-tight text-[#1F1B18] dark:text-[#F3EFEA] whitespace-nowrap"
          >
            <Flower2 className="h-4 w-4 text-[#C84B6E] dark:text-[#E87A9A]" aria-hidden="true" />
            <span>EasyTOEIC</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#EAE3DC] bg-white text-[#4A433D] hover:bg-[#F4EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#302B28] dark:bg-[#221F1D] dark:text-[#E7E1DB]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#E87A9A]" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[#C84B6E]" aria-hidden="true" />
            )}
          </button>
          <div
            aria-label="Tài khoản Minh Anh"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F6E1E8] text-xs font-semibold text-[#8E2947] border border-[#ECC8D4] dark:bg-[#3A232C] dark:text-[#F7B2C6] dark:border-[#593443]"
          >
            MA
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu EasyTOEIC">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/40"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 left-0 w-[276px] max-w-[85vw] border-r border-[#EAE3DC] bg-[#F6F2EE] dark:border-[#2C2724] dark:bg-[#1C1917] overflow-y-auto"
            >
              {renderSidebarInner(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop Frame */}
      <div className="flex min-h-screen">
        <aside className="hidden lg:block lg:w-[252px] lg:shrink-0 border-r border-[#EAE3DC] bg-[#F5F1ED] dark:border-[#2C2724] dark:bg-[#1B1817]">
          <div className="sticky top-0 h-screen overflow-y-auto">
            {renderSidebarInner(false)}
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          {scopeNotice && (
            <div className="border-b border-[#EED7DF] bg-[#FDF5F7] px-4 py-2.5 text-xs text-[#6B293D] dark:border-[#492C36] dark:bg-[#26191E] dark:text-[#F2BDCB]">
              <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
                <p>{scopeNotice}</p>
                <button
                  type="button"
                  onClick={() => setScopeNotice(null)}
                  aria-label="Đóng thông báo"
                  className="shrink-0 rounded p-1 hover:bg-[#F5DCE4] dark:hover:bg-[#3A222B]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
