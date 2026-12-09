'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  Flame,
  Home,
  Layers,
  GitCompareArrows,
  ClipboardCheck,
  Gamepad2,
  Clock,
  Snowflake,
  User,
  LogOut,
  Loader2,
  CircleHelp,
  FileSpreadsheet,
  ChartNoAxesCombined,
} from 'lucide-react';
import { StudyStats } from '../lib/types';
import { getCurrentProfile } from '@/services/profileService';
import type { UserProfile } from '@/services/profileService';
import { signOut } from '@/lib/auth/actions';
import { clearStudySession } from '@/lib/session/storage';
import {
  addTodayStudySeconds,
  getStreakFreezeCount,
  getTodayStudyMinutes,
} from '@/lib/studyTimeTracker';
import Image from 'next/image';
import { useLearningRollout } from '@/features/gamification/components/LearningRollout';

export type NavbarTab =
  | 'dashboard'
  | 'flashcard'
  | 'synonyms'
  | 'vocab-manager'
  | 'toeic-tests'
  | 'games';

interface NavbarProps {
  activeTab: NavbarTab | 'account' | 'progress';
  setActiveTab: (tab: NavbarTab) => void;
  stats?: StudyStats;
  currentStreak: number | null; // Null until the authoritative aggregate succeeds.
  streakFreezeCount?: number | null;
  onOpenSqlModal?: () => void;
  onOpenAddModal?: () => void;
  onNavigate?: (href: string) => void;
  onOpenGuide?: (tab?: 'roadmap' | 'ai-excel') => void;
  localProgressUserId?: string;
  trackForegroundTime?: boolean;
}

const STUDY_TICK_SECONDS = 15;
const DROPDOWN_CLOSE_DELAY_MS = 140;

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentStreak,
  streakFreezeCount,
  onNavigate,
  onOpenGuide,
  localProgressUserId,
  trackForegroundTime = true,
}) => {
  const router = useRouter();
  const rollout = useLearningRollout();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [todayMinutes, setTodayMinutes] = useState<number>(() => getTodayStudyMinutes());
  const [freezeCount, setFreezeCount] = useState<number>(() => getStreakFreezeCount());

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  // Shared layouts keep this navbar mounted between game routes.
  useEffect(() => {
    let isActive = true;

    const loadProfile = async () => {
      try {
        const profileData = await getCurrentProfile();
        if (isActive) {
          setProfile(profileData);
          setIsLoadingProfile(false);
        }
      } catch (err) {
        console.error('Load profile error:', err);
        if (isActive) {
          setIsLoadingProfile(false);
        }
      }
    };

    loadProfile();
    window.addEventListener('profile-updated', loadProfile);

    return () => {
      isActive = false;
      window.removeEventListener('profile-updated', loadProfile);
    };
  }, []);

  // Track real active foreground study time in the app today
  useEffect(() => {
    if (!trackForegroundTime) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        const totalSeconds = addTodayStudySeconds(STUDY_TICK_SECONDS);
        setTodayMinutes(Math.floor(totalSeconds / 60));
      }
    }, STUDY_TICK_SECONDS * 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setTodayMinutes(getTodayStudyMinutes());
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [trackForegroundTime]);

  // Cleanup close timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Close dropdown on Escape
  useEffect(() => {
    if (!isMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const cancelCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openMenu = useCallback(() => {
    cancelCloseTimer();
    setTodayMinutes(getTodayStudyMinutes());
    setFreezeCount(getStreakFreezeCount());
    setIsMenuOpen(true);
  }, [cancelCloseTimer]);

  const scheduleCloseMenu = useCallback(() => {
    cancelCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setIsMenuOpen(false);
    }, DROPDOWN_CLOSE_DELAY_MS);
  }, [cancelCloseTimer]);

  const handleMenuBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    const nextFocused = event.relatedTarget as Node | null;
    if (nextFocused && menuContainerRef.current?.contains(nextFocused)) {
      return;
    }
    setIsMenuOpen(false);
  };

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      if (profile?.id) {
        clearStudySession(profile.id);
      }
      await signOut();
    } catch (error) {
      console.error('Sign out error:', error);
      setIsSigningOut(false);
    }
  };

  const displayName =
    profile?.displayName?.trim() ||
    profile?.email?.split('@')[0] ||
    'Học viên';
  const avatarInitial = displayName[0]?.toUpperCase() || 'U';
  const isAccountActive = activeTab === 'account';
  const effectiveFreezeCount =
    typeof streakFreezeCount === 'number' ? streakFreezeCount : freezeCount;

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-white/90 border-b border-[#FCE7F3] shadow-2xs">
      <div className="w-full px-3 sm:px-5 lg:px-7 h-12 flex items-center justify-between gap-2 lg:h-14 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        {/* Brand Logo */}
        <div
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-2 cursor-pointer justify-self-start shrink-0"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveTab('dashboard');
            }
          }}
          aria-label="Về trang tổng quan"
        >
          <Image src="/logo.svg" alt="" width={30} height={30} />
          <span className="text-lg font-extrabold text-pink-600">EasyTOEIC</span>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden lg:flex items-center gap-1 whitespace-nowrap">
          <button
            data-onboarding-target="nav-dashboard"
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-pink-50 text-pink-700'
                : 'text-gray-500 hover:text-[#F472B6] hover:bg-pink-50'
            }`}
            aria-current={activeTab === 'dashboard' ? 'page' : undefined}
          >
            <Home className="w-4 h-4" />
            Tổng Quan
          </button>

          <button
            data-onboarding-target="nav-flashcard"
            onClick={() => setActiveTab('flashcard')}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'flashcard'
                ? 'bg-pink-50 text-pink-700'
                : 'text-gray-500 hover:text-[#F472B6] hover:bg-pink-50'
            }`}
            aria-current={activeTab === 'flashcard' ? 'page' : undefined}
          >
            <Sparkles className="w-4 h-4" />
            Luyện Flashcards
          </button>

          <button
            onClick={() => setActiveTab('toeic-tests')}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'toeic-tests'
                ? 'bg-pink-50 text-pink-700'
                : 'text-gray-500 hover:text-[#F472B6] hover:bg-pink-50'
            }`}
            aria-current={activeTab === 'toeic-tests' ? 'page' : undefined}
          >
            <ClipboardCheck className="w-4 h-4" />
            Luyện đề
          </button>

          <button
            onClick={() => setActiveTab('synonyms')}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'synonyms'
                ? 'bg-pink-50 text-pink-700'
                : 'text-gray-500 hover:text-[#F472B6] hover:bg-pink-50'
            }`}
            aria-current={activeTab === 'synonyms' ? 'page' : undefined}
          >
            <GitCompareArrows className="w-4 h-4" />
            Từ đồng nghĩa
          </button>

          <button
            data-onboarding-target="nav-vocab-manager"
            onClick={() => setActiveTab('vocab-manager')}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'vocab-manager'
                ? 'bg-pink-50 text-pink-700'
                : 'text-gray-500 hover:text-[#F472B6] hover:bg-pink-50'
            }`}
            aria-current={activeTab === 'vocab-manager' ? 'page' : undefined}
          >
            <Layers className="w-4 h-4" />
            Quản Lý Từ Vựng
          </button>

          <button
            data-onboarding-target="nav-games"
            onClick={() => setActiveTab('games')}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'games'
                ? 'bg-pink-50 text-pink-700'
                : 'text-gray-500 hover:text-[#F472B6] hover:bg-pink-50'
            }`}
            aria-current={activeTab === 'games' ? 'page' : undefined}
          >
            <Gamepad2 className="w-4 h-4" />
            Game
          </button>
        </nav>

        {/* Action Badges & User Profile Hover Dropdown */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 justify-self-end">
          {((rollout.enabled && profile?.id === rollout.ownerId)
            || (process.env.NODE_ENV === 'development' && localProgressUserId && profile?.id === localProgressUserId)) && (
            <Link
              href="/app/progress"
              prefetch={false}
              aria-label="Tiến độ học tập"
              aria-current={activeTab === 'progress' ? 'page' : undefined}
              title="Tiến độ học tập"
              onClick={(event) => {
                if (onNavigate) { event.preventDefault(); onNavigate('/app/progress'); }
              }}
              className="flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg bg-pink-50 px-2.5 py-2 text-sm font-semibold text-pink-700 transition-colors hover:bg-pink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
            >
              <ChartNoAxesCombined aria-hidden="true" className="h-4 w-4" />
              <span className="hidden sm:inline">Tiến độ học tập</span>
            </Link>
          )}
          {/* Quick Guide Trigger */}
          {onOpenGuide && (
            <button
              type="button"
              onClick={() => onOpenGuide('roadmap')}
              title="Hướng dẫn sử dụng & Tạo Excel bằng AI"
              aria-label="Hướng dẫn sử dụng"
              className="flex items-center justify-center w-8 h-8 rounded-full border border-[#FCE7F3] bg-[#FFF7FA] text-[#9D174D] hover:bg-[#FFF1F2] hover:border-[#FBCFE8] transition-colors cursor-pointer"
            >
              <CircleHelp className="w-4 h-4" />
            </button>
          )}

          {/* Daily Streak Badge */}
          <div className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 bg-[#FFF1F2] border border-[#FCE7F3] rounded-2xl text-[11px] sm:text-xs font-bold text-[#DB2777]">
            <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F472B6] fill-[#F472B6] shrink-0" />
            <span
              className="whitespace-nowrap tabular-nums"
              aria-label="Chuỗi ngày học tập"
              aria-busy={currentStreak === null}
            >
              {currentStreak === null ? (
                <span
                  className="inline-block h-3 w-4 rounded bg-pink-200/70 motion-safe:animate-pulse"
                  aria-hidden="true"
                />
              ) : (
                currentStreak
              )}
            </span>
          </div>

          {/* User Avatar Trigger + Hover Dropdown Popover */}
          <div
            ref={menuContainerRef}
            className="relative"
            onMouseEnter={openMenu}
            onMouseLeave={scheduleCloseMenu}
            onFocus={openMenu}
            onBlur={handleMenuBlur}
          >
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                if (onNavigate) onNavigate('/app/account'); else router.push('/app/account');
              }}
              className={`relative flex items-center justify-center rounded-full p-0.5 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] focus-visible:ring-offset-2 ${
                isAccountActive || isMenuOpen
                  ? 'ring-2 ring-[#F472B6]/60 bg-[#FFF1F2]'
                  : 'ring-1 ring-[#FBCFE8] hover:ring-2 hover:ring-[#F472B6]/60'
              }`}
              aria-label="Tài khoản cá nhân"
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
            >
              {isLoadingProfile ? (
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-pink-100 animate-pulse" />
              ) : profile?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatarUrl}
                  alt={displayName}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover bg-white"
                />
              ) : (
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FFF1F2] text-[#DB2777] flex items-center justify-center text-sm font-extrabold">
                  {avatarInitial}
                </div>
              )}
            </button>

            {/* Hover Dropdown Panel with invisible top bridge so cursor never drops */}
            {isMenuOpen && (
              <div
                className="absolute right-0 top-full pt-2.5 z-50 w-[284px]"
                onMouseEnter={openMenu}
                onMouseLeave={scheduleCloseMenu}
              >
                <div
                  role="menu"
                  aria-label="Menu tài khoản"
                  className="rounded-2xl border border-[#FBCFE8]/90 bg-white shadow-[0_18px_48px_rgba(45,27,36,0.14)] overflow-hidden animate-in fade-in zoom-in-95 duration-150 origin-top-right"
                >
                  {/* Top Identity + Study Metrics Strip */}
                  <div className="px-4 pt-4 pb-3.5 space-y-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-extrabold text-[#2D1B24] tracking-tight truncate">
                        {displayName}
                      </p>
                      {profile?.email && (
                        <p className="text-[11px] font-medium text-[#7D6671] truncate mt-0.5">
                          {profile.email}
                        </p>
                      )}
                    </div>

                    {/* 3-Metric Tinted Pill: Streak · Today Study Time · Freeze */}
                    <div className="rounded-xl bg-[#FFF7FA] border border-[#FCE7F3] px-3 py-2.5 flex items-center justify-between gap-2">
                      {/* Streak */}
                      <div
                        className="flex items-center gap-1 text-xs"
                        title="Chuỗi ngày học liên tiếp"
                      >
                        <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                        <span className="font-extrabold text-amber-600 tabular-nums">
                          {currentStreak === null ? '—' : currentStreak}
                        </span>
                        <span className="font-medium text-[#6B5560]">ngày</span>
                      </div>

                      {/* Today Study Time */}
                      <div
                        className="flex items-center gap-1 text-xs"
                        title="Thời gian đã học trong ứng dụng hôm nay"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#DB2777] shrink-0" />
                        <span className="font-extrabold text-[#DB2777] tabular-nums">
                          {todayMinutes}m
                        </span>
                        <span className="font-medium text-[#6B5560]">hôm nay</span>
                      </div>

                      {/* Streak Freeze */}
                      <div
                        className="flex items-center gap-1 text-xs"
                        title="Freeze giữ chuỗi khi lỡ một ngày"
                      >
                        <Snowflake className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span className="font-extrabold text-sky-600 tabular-nums">
                          {effectiveFreezeCount}
                        </span>
                      </div>
                    </div>

                    {/* Concise Freeze Helper */}
                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#7D6671] px-0.5">
                      <Snowflake className="w-3 h-3 text-sky-500 shrink-0" />
                      <span>Freeze giữ chuỗi khi lỡ một ngày</span>
                    </p>
                  </div>

                  {/* Account Navigation Items */}
                  <div className="border-t border-[#FCE7F3] py-1.5 px-1.5 space-y-0.5">
                    <Link
                      href="/app/account"
                      role="menuitem"
                      onClick={(event) => {
                        setIsMenuOpen(false);
                        if (onNavigate) { event.preventDefault(); onNavigate('/app/account'); }
                      }}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold transition-colors ${
                        isAccountActive
                          ? 'bg-[#FFF1F2] text-[#DB2777]'
                          : 'text-[#2D1B24] hover:bg-[#FFF7FA]'
                      }`}
                    >
                      <User className="w-4 h-4 text-[#7D6671] shrink-0" />
                      <span>Thông tin cá nhân</span>
                    </Link>

                    {onOpenGuide && (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMenuOpen(false);
                            onOpenGuide('roadmap');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold text-[#2D1B24] hover:bg-[#FFF7FA] transition-colors cursor-pointer text-left"
                        >
                          <CircleHelp className="w-4 h-4 text-[#7D6671] shrink-0" />
                          <span>Hướng dẫn sử dụng</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMenuOpen(false);
                            onOpenGuide('ai-excel');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold text-[#2D1B24] hover:bg-[#FFF7FA] transition-colors cursor-pointer text-left"
                        >
                          <FileSpreadsheet className="w-4 h-4 text-[#EC4899] shrink-0" />
                          <span>Tạo Excel bằng AI</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* Sign Out Action */}
                  <div className="border-t border-[#FCE7F3] py-1.5 px-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold text-[#E11D48] hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isSigningOut ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          <span>Đang đăng xuất...</span>
                        </>
                      ) : (
                        <>
                          <LogOut className="w-4 h-4 shrink-0" />
                          <span>Đăng xuất</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Navigation Row - Single instance */}
      <nav
        className="flex lg:hidden items-center justify-around border-t border-[#FCE7F3] py-1 bg-white px-1 text-xs"
        aria-label="Mobile navigation"
      >
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl min-w-[60px] ${
            activeTab === 'dashboard' ? 'text-[#F472B6] font-bold' : 'text-gray-500'
          }`}
          aria-current={activeTab === 'dashboard' ? 'page' : undefined}
        >
          <Home className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="text-[10px] sm:text-xs">Tổng quan</span>
        </button>
        <button
          onClick={() => setActiveTab('flashcard')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl min-w-[60px] ${
            activeTab === 'flashcard' ? 'text-[#F472B6] font-bold' : 'text-gray-500'
          }`}
          aria-current={activeTab === 'flashcard' ? 'page' : undefined}
        >
          <Sparkles className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="text-[10px] sm:text-xs">Flashcard</span>
        </button>
        <button
          onClick={() => setActiveTab('toeic-tests')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl min-w-[60px] ${
            activeTab === 'toeic-tests' ? 'text-[#F472B6] font-bold' : 'text-gray-500'
          }`}
          aria-current={activeTab === 'toeic-tests' ? 'page' : undefined}
        >
          <ClipboardCheck className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="text-[10px] sm:text-xs">Luyện đề</span>
        </button>
        <button
          onClick={() => setActiveTab('synonyms')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl min-w-[60px] ${
            activeTab === 'synonyms' ? 'text-[#F472B6] font-bold' : 'text-gray-500'
          }`}
          aria-current={activeTab === 'synonyms' ? 'page' : undefined}
        >
          <GitCompareArrows className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="text-[10px] sm:text-xs">Đồng nghĩa</span>
        </button>
        <button
          onClick={() => setActiveTab('vocab-manager')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl min-w-[56px] ${
            activeTab === 'vocab-manager' ? 'text-[#F472B6] font-bold' : 'text-gray-500'
          }`}
          aria-current={activeTab === 'vocab-manager' ? 'page' : undefined}
        >
          <Layers className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="text-[10px] sm:text-xs">Quản lý</span>
        </button>
        <button
          onClick={() => setActiveTab('games')}
          className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl min-w-[56px] ${
            activeTab === 'games' ? 'text-[#F472B6] font-bold' : 'text-gray-500'
          }`}
          aria-current={activeTab === 'games' ? 'page' : undefined}
        >
          <Gamepad2 className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="text-[10px] sm:text-xs">Game</span>
        </button>
      </nav>
    </header>
  );
};
