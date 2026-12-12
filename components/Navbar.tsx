'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  Flame,
  Home,
  Layers,
  GitCompareArrows,
  ClipboardCheck,
  Gamepad2,
  Trophy,
  Clock,
  Snowflake,
  LogOut,
  Loader2,
  CircleHelp,
  FileSpreadsheet,
  Menu,
  Settings,
  BookOpen,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { CommunityMenu } from './CommunityMenu';
import { ThemeToggle } from './ThemeToggle';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from './ui/sidebar';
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
import { useLearningRollout } from '@/features/gamification/components/LearningRollout';

export type NavbarTab =
  | 'dashboard'
  | 'flashcard'
  | 'synonyms'
  | 'vocab-manager'
  | 'toeic-tests'
  | 'games';

interface NavbarProps {
  activeTab: NavbarTab | 'account' | 'progress' | 'knowledge';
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
  /** Page content, rendered beside the sidebar under the top bar. */
  children?: React.ReactNode;
}

interface NavItem {
  tab: NavbarTab;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  onboardingTarget?: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { tab: 'dashboard', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: Home, onboardingTarget: 'nav-dashboard' },
  { tab: 'flashcard', label: 'Luyện Flashcards', shortLabel: 'Flashcard', icon: Sparkles, onboardingTarget: 'nav-flashcard' },
  { tab: 'toeic-tests', label: 'Luyện đề', shortLabel: 'Luyện đề', icon: ClipboardCheck },
  { tab: 'synonyms', label: 'Từ đồng nghĩa', shortLabel: 'Đồng nghĩa', icon: GitCompareArrows },
  { tab: 'vocab-manager', label: 'Quản lý từ vựng', shortLabel: 'Quản lý', icon: Layers, onboardingTarget: 'nav-vocab-manager' },
  { tab: 'games', label: 'Game', shortLabel: 'Game', icon: Gamepad2, onboardingTarget: 'nav-games' },
];

const BOTTOM_TABS: readonly NavbarTab[] = ['dashboard', 'flashcard', 'toeic-tests', 'games'];
const STUDY_TICK_SECONDS = 15;
const COMMUNITY_NAV_CACHE_KEY = 'easytoeic:community-nav-enabled';

function readCachedCommunityEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(COMMUNITY_NAV_CACHE_KEY) === '1';
  } catch {
    return false;
  }
}

export const Navbar: React.FC<NavbarProps> = (props) => (
  <SidebarProvider className="bg-canvas text-ink">
    <AppChrome {...props} />
  </SidebarProvider>
);

function AppChrome({
  activeTab,
  setActiveTab,
  currentStreak,
  streakFreezeCount,
  onNavigate,
  onOpenGuide,
  localProgressUserId,
  trackForegroundTime = true,
  children,
}: NavbarProps) {
  const router = useRouter();
  const rollout = useLearningRollout();
  const { setOpenMobile, isMobile } = useSidebar();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [todayMinutes, setTodayMinutes] = useState<number>(() => getTodayStudyMinutes());
  const [freezeCount, setFreezeCount] = useState<number>(() => getStreakFreezeCount());
  const [cachedCommunity, setCachedCommunity] = useState<boolean>(() => readCachedCommunityEnabled());

  // Shared layouts keep this chrome mounted between game routes.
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
        setFreezeCount(getStreakFreezeCount());
      }
    }, STUDY_TICK_SECONDS * 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setTodayMinutes(getTodayStudyMinutes());
        setFreezeCount(getStreakFreezeCount());
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [trackForegroundTime]);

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

  const goTab = useCallback((tab: NavbarTab) => {
    setOpenMobile(false);
    setActiveTab(tab);
  }, [setActiveTab, setOpenMobile]);

  const goPath = useCallback((href: string) => {
    setOpenMobile(false);
    if (onNavigate) onNavigate(href);
    else router.push(href);
  }, [onNavigate, router, setOpenMobile]);

  const goAccount = useCallback(() => {
    setOpenMobile(false);
    if (onNavigate) onNavigate('/app/account');
    else router.push('/app/account');
  }, [onNavigate, router, setOpenMobile]);

  const displayName =
    profile?.displayName?.trim() ||
    profile?.email?.split('@')[0] ||
    'Học viên';
  const avatarInitial = displayName[0]?.toUpperCase() || 'U';
  const isAccountActive = activeTab === 'account';
  const effectiveFreezeCount = typeof streakFreezeCount === 'number' ? streakFreezeCount : freezeCount;
  const showCommunity = (rollout.enabled && profile?.id === rollout.ownerId)
    || (process.env.NODE_ENV === 'development' && localProgressUserId && profile?.id === localProgressUserId);

  useEffect(() => {
    try {
      if (showCommunity) {
        window.sessionStorage.setItem(COMMUNITY_NAV_CACHE_KEY, '1');
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCachedCommunity(true);
      } else if (!isLoadingProfile && rollout.ready) {
        window.sessionStorage.removeItem(COMMUNITY_NAV_CACHE_KEY);
        setCachedCommunity(false);
      }
    } catch {
      // ignore storage errors in restricted contexts
    }
  }, [isLoadingProfile, rollout.ready, showCommunity]);

  const showSidebarLeaderboard =
    showCommunity ||
    activeTab === 'progress' ||
    ((isLoadingProfile || !rollout.ready) && cachedCommunity);

  return (
    <>
      <Sidebar className="border-line">
        <SidebarHeader className="px-4 pt-5 pb-2">
          <button
            type="button"
            onClick={() => goTab('dashboard')}
            aria-label="Về trang tổng quan"
            className="flex cursor-pointer items-center gap-2.5 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Image src="/logo.svg" alt="" width={34} height={34} />
            <span>
              <span className="block text-lg font-extrabold leading-tight text-accent-text">EasyTOEIC</span>
              <span className="block text-[11px] leading-tight text-ink-2">Học · Luyện · Tiến bộ</span>
            </span>
          </button>
        </SidebarHeader>

        <SidebarContent className="px-2">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {NAV_ITEMS.map(({ tab, label, icon: Icon, onboardingTarget }) => (
                  <SidebarMenuItem key={tab}>
                    <SidebarMenuButton
                      size="lg"
                      isActive={activeTab === tab}
                      onClick={() => goTab(tab)}
                      aria-current={activeTab === tab ? 'page' : undefined}
                      data-onboarding-target={onboardingTarget}
                      className="rounded-2xl px-3.5 text-[15px] font-semibold text-ink-2 hover:bg-tint hover:text-accent-text data-[active=true]:bg-tint data-[active=true]:text-accent-text"
                    >
                      <Icon className="!size-5" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
                <SidebarMenuItem>
                  <SidebarMenuButton size="lg" isActive={activeTab === 'knowledge'}
                    onClick={() => goPath('/app/knowledge')} aria-current={activeTab === 'knowledge' ? 'page' : undefined}
                    className="rounded-2xl px-3.5 text-[15px] font-semibold text-ink-2 hover:bg-tint hover:text-accent-text data-[active=true]:bg-tint data-[active=true]:text-accent-text">
                    <BookOpen className="!size-5" /><span>Kiến thức TOEIC</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {showSidebarLeaderboard && <SidebarMenuItem>
                  <SidebarMenuButton
                    size="lg"
                    isActive={activeTab === 'progress'}
                    onClick={() => goPath('/app/progress/community')}
                    className="rounded-2xl px-3.5 text-[15px] font-semibold text-ink-2 hover:bg-tint hover:text-accent-text data-[active=true]:bg-tint data-[active=true]:text-accent-text"
                  >
                    <Trophy className="!size-5" />
                    <span>Bảng xếp hạng</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="gap-3 p-3">
          {onOpenGuide && (
            <div className="rounded-3xl border border-line bg-tint/70 p-4">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-xl bg-surface text-accent-text shadow-2xs">
                  <CircleHelp aria-hidden="true" className="size-4" />
                </span>
                <p className="text-sm font-bold text-ink">Cần trợ giúp?</p>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-2">
                Xem hướng dẫn nhanh hoặc dùng AI tạo file Excel từ vựng.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => { setOpenMobile(false); onOpenGuide('roadmap'); }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  <CircleHelp aria-hidden="true" className="size-3.5" /> Hướng dẫn
                </button>
                <button
                  type="button"
                  onClick={() => { setOpenMobile(false); onOpenGuide('ai-excel'); }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition-colors hover:bg-canvas-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <FileSpreadsheet aria-hidden="true" className="size-3.5 text-accent-text" /> Excel AI
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-2xl p-1">
            <button
              type="button"
              onClick={goAccount}
              aria-label="Tài khoản cá nhân"
              aria-current={isAccountActive ? 'page' : undefined}
              className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-2xl p-1.5 text-left transition-colors hover:bg-tint-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${isAccountActive ? 'bg-tint' : ''}`}
            >
              {isLoadingProfile ? (
                <span className="size-10 shrink-0 animate-pulse rounded-full bg-tint-2" />
              ) : profile?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatarUrl} alt="" className="size-10 shrink-0 rounded-full bg-surface object-cover" />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint-2 text-sm font-extrabold text-accent-text">
                  {avatarInitial}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-ink">{displayName}</span>
                <span className="flex items-center gap-1 text-xs text-ink-2" title="Thời gian đã học trong ứng dụng hôm nay">
                  <Clock aria-hidden="true" className="size-3 shrink-0" />
                  <span className="tabular-nums">{todayMinutes} phút hôm nay</span>
                </span>
              </span>
              <Settings aria-hidden="true" className="ml-auto size-4 shrink-0 text-ink-3" />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              aria-label={isSigningOut ? 'Đang đăng xuất' : 'Đăng xuất'}
              title="Đăng xuất"
              className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-no-text transition-colors hover:bg-no-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
            >
              {isSigningOut ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <LogOut aria-hidden="true" className="size-4" />}
            </button>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0 bg-canvas pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2.5 border-b border-line bg-canvas/85 px-3.5 backdrop-blur-md sm:px-6">
          <SidebarTrigger aria-label="Mở menu" className="-ml-1 size-10 rounded-full text-ink hover:bg-tint hover:text-accent-text md:hidden" />

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
            {showCommunity && <CommunityMenu active={activeTab === 'progress'} onNavigate={onNavigate} />}
            <div
              className="flex items-center gap-1 rounded-full bg-tint px-2.5 py-1.5 text-xs font-bold text-accent-text sm:gap-1.5 sm:px-3 sm:text-sm"
              title="Chuỗi ngày học liên tiếp"
            >
              <Flame aria-hidden="true" className="size-3.5 shrink-0 fill-current sm:size-4" />
              <span className="tabular-nums" aria-label="Chuỗi ngày học tập" aria-busy={currentStreak === null}>
                {currentStreak === null ? (
                  <span className="inline-block h-3 w-4 rounded bg-tint-2 motion-safe:animate-pulse" aria-hidden="true" />
                ) : (
                  currentStreak
                )}
              </span>
            </div>
            <div
              className="flex items-center gap-1 rounded-full bg-sky-bg px-2.5 py-1.5 text-xs font-bold text-sky-fg sm:gap-1.5 sm:px-3 sm:text-sm"
              title="Freeze giữ chuỗi khi lỡ một ngày"
            >
              <Snowflake aria-hidden="true" className="size-3.5 shrink-0 sm:size-4" />
              <span className="tabular-nums" aria-label="Streak freeze">{effectiveFreezeCount}</span>
            </div>
            {onOpenGuide && (
              <button
                type="button"
                onClick={() => onOpenGuide('roadmap')}
                title="Hướng dẫn sử dụng & Tạo Excel bằng AI"
                aria-label="Hướng dẫn sử dụng"
                className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-ink-2 transition-colors hover:bg-tint hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <CircleHelp aria-hidden="true" className="size-4" />
              </button>
            )}
            <ThemeToggle className="size-9" />
          </div>
        </header>

        {children}
      </SidebarInset>

      {/* Bottom tab bar on phones, as in the mobile reference */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/95 px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.filter((item) => BOTTOM_TABS.includes(item.tab)).map(({ tab, shortLabel, icon: Icon, onboardingTarget }) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => goTab(tab)}
              aria-current={active ? 'page' : undefined}
              data-onboarding-target={isMobile ? onboardingTarget : undefined}
              className={`flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${active ? 'text-accent-text' : 'text-ink-2'}`}
            >
              <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? 'bg-tint' : ''}`}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              {shortLabel}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setOpenMobile(true)}
          className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold text-ink-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="flex h-7 w-12 items-center justify-center rounded-full">
            <Menu aria-hidden="true" className="size-5" />
          </span>
          Thêm
        </button>
      </nav>
    </>
  );
}

/** Used by shells that need a plain link to the account page without the full chrome. */
export function AccountLink({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <Link href="/app/account" className={className}>{children}</Link>;
}
