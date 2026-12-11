'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  Sparkles,
  CheckCircle2,
  Clock,
  BookOpen,
  Play,
  Search,
  GitCompareArrows,
  PlusCircle,
  ArrowRight,
  Target,
  Settings,
  X,
  Layers,
  Calendar,
  Trophy,
  Brain,
  ArrowLeft,
  Volume2,
  RotateCcw,
  Flame,
  Check,
  AlertTriangle,
  RefreshCw,
  ClipboardCheck,
  Gamepad2,
  Snowflake
} from 'lucide-react';
import { FlashcardInitialFilter, Topic, StudyStats, Vocabulary } from '../lib/types';
import { Pip } from './mascot/Pip';
import { IconBadge } from './ui/IconBadge';
import { DashboardMiniLeaderboard } from './DashboardMiniLeaderboard';
import { getCurrentProfile } from '@/services/profileService';
import { SrsRating } from '../services/vocabService';
import {
  IdempotencyConflictError,
  LegacyIdempotencyResultError,
  type RatingResult,
} from '../services/progressService';
import {
  type DashboardMetrics,
  type WeekActivityPoint
} from '../services/dashboardService';
import { getLocalDateKey } from '../lib/date/localDate';
// Loaded only for Gamification rollout accounts so GSAP ScrollTrigger/DrawSVG stay out of the base bundle.
const DashboardProgressPanel = dynamic(
  () => import('../features/gamification/components/DashboardProgressPanel').then(module => module.DashboardProgressPanel),
  { ssr: false },
);

interface DashboardProps {
  userId: string | null;
  userName?: string | null;
  topics: Topic[];
  vocabularies: Vocabulary[];
  stats: StudyStats;
  dashboardMetrics: DashboardMetrics | null; // Phase 9.8: Passed from parent
  weekActivity: Array<WeekActivityPoint>; // Phase 9.8: Passed from parent
  isLoadingMetrics: boolean; // Phase 9.8: Passed from parent
  isLoadingWeekActivity?: boolean;
  onSelectTopicForFlashcard: (topicId: string, initialStatus?: FlashcardInitialFilter) => void;
  onSelectTopicForSynonyms: (topicId: string) => void;
  onOpenToeicTests?: () => void;
  onOpenCollectionModal: () => void;
  onboardingSlot?: React.ReactNode;
  /** Set only for accounts in the Gamification rollout; renders the personal progress overview. */
  progressUserId?: string;
  onUpdateProgress?: (
    vocabId: string,
    status: 'learning' | 'mastered',
    rating?: SrsRating,
    idempotencyKey?: string
  ) => Promise<RatingResult>;
}

export const Dashboard: React.FC<DashboardProps> = ({
  userId,
  userName,
  topics,
  vocabularies,
  dashboardMetrics,
  weekActivity,
  isLoadingMetrics,
  isLoadingWeekActivity = isLoadingMetrics,
  onSelectTopicForFlashcard,
  onSelectTopicForSynonyms,
  onOpenToeicTests,
  onOpenCollectionModal,
  onboardingSlot,
  progressUserId,
  onUpdateProgress,
}) => {
  // Parent owns dashboard metrics and refreshes them with vocabulary changes.
  const [fetchedName, setFetchedName] = useState<string | null>(null);

  useEffect(() => {
    if (userName || !userId) return;
    let active = true;
    void getCurrentProfile()
      .then((profile) => {
        if (!active || !profile) return;
        const raw = profile.displayName?.trim() || profile.email?.split('@')[0] || null;
        if (raw) setFetchedName(raw);
      })
      .catch(() => {
        // Ignore profile lookup errors in tests or offline mode
      });
    return () => {
      active = false;
    };
  }, [userId, userName]);

  const resolvedName = userName ?? fetchedName;

  // Daily Goal Settings State (user-scoped localStorage)
  const [dailyGoal, setDailyGoal] = useState<number>(() => {
    if (typeof window === 'undefined') return 20;
    // Will be updated by effect when userId loads
    return 20;
  });
  const [dailyReviewLimit, setDailyReviewLimit] = useState<number>(() => {
    if (typeof window === 'undefined') return 20;
    return 20;
  });
  const [unlimitedReview, setUnlimitedReview] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return true;
  });

  // Load user-scoped settings when userId becomes available
  useEffect(() => {
    if (!userId || typeof window === 'undefined') return;

    const savedGoal = localStorage.getItem(`vocab_daily_goal:${userId}`);
    const savedLimit = localStorage.getItem(`vocab_daily_review_limit:${userId}`);
    const savedUnlimited = localStorage.getItem(`vocab_unlimited_review:${userId}`);

    const newGoal = savedGoal ? parseInt(savedGoal, 10) || 20 : 20;
    const newLimit = savedLimit ? parseInt(savedLimit, 10) || 20 : 20;
    const newUnlimited = savedUnlimited !== null ? savedUnlimited === 'true' : true;

    // Sync with localStorage - this is the intended use case for setState in effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDailyGoal(prev => prev !== newGoal ? newGoal : prev);
    setDailyReviewLimit(prev => prev !== newLimit ? newLimit : prev);
    setUnlimitedReview(prev => prev !== newUnlimited ? newUnlimited : prev);
  }, [userId]);

  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [tempGoal, setTempGoal] = useState<number>(20);
  const [tempUnlimited, setTempUnlimited] = useState<boolean>(true);
  const [tempReviewLimit, setTempReviewLimit] = useState<number>(20);

  const handleOpenGoalModal = () => {
    setTempGoal(dailyGoal);
    setTempUnlimited(unlimitedReview);
    setTempReviewLimit(dailyReviewLimit);
    setIsGoalModalOpen(true);
  };

  const handleSaveGoalSettings = () => {
    const validGoal = Math.min(100, Math.max(1, tempGoal || 20));
    const validReviewLimit = Math.min(999, Math.max(1, tempReviewLimit || 20));
    setDailyGoal(validGoal);
    setDailyReviewLimit(validReviewLimit);
    setUnlimitedReview(tempUnlimited);
    if (typeof window !== 'undefined' && userId) {
      localStorage.setItem(`vocab_daily_goal:${userId}`, validGoal.toString());
      localStorage.setItem(`vocab_daily_review_limit:${userId}`, validReviewLimit.toString());
      localStorage.setItem(`vocab_unlimited_review:${userId}`, tempUnlimited.toString());
    }
    setIsGoalModalOpen(false);
  };

  const [activeDetailView, setActiveDetailView] = useState<'pending' | 'mastered' | 'difficult' | null>(null);
  const [detailSearchTerm, setDetailSearchTerm] = useState('');

  // Relearn confirmation modal state
  const [relearnConfirmModal, setRelearnConfirmModal] = useState<{
    isOpen: boolean;
    vocabId: string;
    vocabWord: string;
  }>({ isOpen: false, vocabId: '', vocabWord: '' });
  const [isRelearnSubmitting, setIsRelearnSubmitting] = useState<boolean>(false);
  const [relearnError, setRelearnError] = useState<string | null>(null);
  const [relearnSuccess, setRelearnSuccess] = useState<string | null>(null);
  const relearnSubmitLockRef = useRef(false);
  const pendingRelearnActionRef = useRef<{
    vocabId: string;
    idempotencyKey: string;
  } | null>(null);

  // Stable timestamp for due-time calculations
  const [nowMs] = useState(() => Date.now());
  // ESC key handler for goal modal
  useEffect(() => {
    if (!isGoalModalOpen) return;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsGoalModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isGoalModalOpen]);

  // ESC key handler for relearn confirmation modal
  useEffect(() => {
    if (!relearnConfirmModal.isOpen) return;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRelearnSubmitting) {
        setRelearnConfirmModal({ isOpen: false, vocabId: '', vocabWord: '' });
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [relearnConfirmModal.isOpen, isRelearnSubmitting]);

  // Auto-dismiss success message after 4 seconds
  useEffect(() => {
    if (!relearnSuccess) return;
    const timer = setTimeout(() => setRelearnSuccess(null), 4000);
    return () => clearTimeout(timer);
  }, [relearnSuccess]);

  const handlePlayAudio = (word: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    }
  };

  // Handler for relearn action with confirmation
  const handleRelearnVocab = async () => {
    if (!relearnConfirmModal.vocabId || !onUpdateProgress || relearnSubmitLockRef.current) return;

    const vocabId = relearnConfirmModal.vocabId;
    const existingAction = pendingRelearnActionRef.current;
    if (existingAction && existingAction.vocabId !== vocabId) {
      setRelearnError('Một thao tác học lại khác chưa được xác nhận. Vui lòng thử lại thao tác đó trước.');
      return;
    }

    const pendingAction = existingAction || {
      vocabId,
      idempotencyKey: crypto.randomUUID(),
    };
    pendingRelearnActionRef.current = pendingAction;
    relearnSubmitLockRef.current = true;

    setIsRelearnSubmitting(true);
    setRelearnError(null);

    try {
      await onUpdateProgress(vocabId, 'learning', 'again', pendingAction.idempotencyKey);

      setRelearnSuccess(`Đã chuyển từ "${relearnConfirmModal.vocabWord}" về danh sách học lại. Từ này sẽ xuất hiện trong phần "Ôn tập" với lịch ôn tập mới.`);
      setRelearnConfirmModal({ isOpen: false, vocabId: '', vocabWord: '' });
      pendingRelearnActionRef.current = null;
    } catch (error) {
      const isPermanentContractError =
        error instanceof IdempotencyConflictError || error instanceof LegacyIdempotencyResultError;
      if (isPermanentContractError) {
        pendingRelearnActionRef.current = null;
      }
      setRelearnError(
        error instanceof IdempotencyConflictError
          ? 'Khóa đánh giá không còn hợp lệ cho thao tác này. Hãy thực hiện thao tác mới.'
          : error instanceof LegacyIdempotencyResultError
            ? 'Kết quả của thao tác cũ không thể khôi phục. Hãy thực hiện thao tác mới.'
            : 'Không thể chuyển từ về danh sách học lại. Vui lòng thử lại.'
      );
      console.error('Relearn error:', error);
    } finally {
      relearnSubmitLockRef.current = false;
      setIsRelearnSubmitting(false);
    }
  };

  // Helper for time remaining calculation
  const formatTimeRemaining = (isoDateStr: string | undefined, nowMs: number) => {
    if (!isoDateStr) return 'Đến hạn';
    const target = new Date(isoDateStr).getTime();
    const diffMs = target - nowMs;
    if (diffMs <= 0) return 'Đến hạn';

    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 60) return `${diffMins}m`;

    const diffHours = Math.floor(diffMins / 60);
    const remMins = diffMins % 60;
    if (diffHours < 24) return `${diffHours}h${remMins}m`;

    const diffDays = Math.floor(diffHours / 24);
    const remHours = diffHours % 24;
    return `${diffDays}d${remHours}h`;
  };

  const pendingLearningVocabs = vocabularies.filter(
    (v) => v.status === 'learning' && v.next_review_at && new Date(v.next_review_at).getTime() > nowMs
  );

  const realPending = pendingLearningVocabs.map((v) => ({
    id: v.id,
    word: v.word,
    meaning: v.meaning,
    due_in: formatTimeRemaining(v.next_review_at ?? undefined, nowMs),
  }));

  const realMastered = vocabularies
    .filter((v) => v.status === 'mastered')
    .map((v) => ({
      id: v.id,
      word: v.word,
      meaning: v.meaning,
      ipa: [v.phonetic_uk ? `UK: ${v.phonetic_uk}` : '', v.phonetic_us ? `US: ${v.phonetic_us}` : ''].filter(Boolean).join(' | ') || '-',
      mastered_date: v.last_reviewed_at ? new Date(v.last_reviewed_at).toLocaleDateString('vi-VN') : 'Mới đây',
    }));

  const realDifficult = vocabularies
    .filter((v) => (v.again_count && v.again_count >= 5) || v.is_difficult)
    .map((v) => ({
      id: v.id,
      word: v.word,
      meaning: v.meaning,
      ipa: [v.phonetic_uk ? `UK: ${v.phonetic_uk}` : '', v.phonetic_us ? `US: ${v.phonetic_us}` : ''].filter(Boolean).join(' | ') || '-',
      fail_count: v.again_count || 5,
    }));

  const pendingSource = realPending;
  const masteredSource = realMastered;
  const difficultSource = realDifficult;

  const pendingItems = pendingSource.filter(
    (item) =>
      item.word.toLowerCase().includes(detailSearchTerm.toLowerCase()) ||
      item.meaning.toLowerCase().includes(detailSearchTerm.toLowerCase())
  );

  const masteredItems = masteredSource.filter(
    (item) =>
      item.word.toLowerCase().includes(detailSearchTerm.toLowerCase()) ||
      item.meaning.toLowerCase().includes(detailSearchTerm.toLowerCase())
  );

  const difficultItems = difficultSource.filter(
    (item) =>
      item.word.toLowerCase().includes(detailSearchTerm.toLowerCase()) ||
      item.meaning.toLowerCase().includes(detailSearchTerm.toLowerCase())
  );

  // Phase 7: Compute New Words Progress from real metrics
  // Phase 9.10A.4 Fix: Use newVocabularyStudiedToday for "Từ mới" display
  const newWordsCount = dashboardMetrics?.newVocabularyStudiedToday || 0;
  const newWordsPercent = Math.min(100, Math.round((newWordsCount / dailyGoal) * 100));

  // Phase 7: Compute Week Days from real Supabase review_logs data
  const weekDays = useMemo(() => {
    const now = new Date();
    const currentDayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon...
    const distanceToMon = (currentDayOfWeek + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - distanceToMon);

    const daysName = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    const activityByDate = new Map<string, WeekActivityPoint>();
    weekActivity.forEach((a) => activityByDate.set(a.date, a));

    const todayStr = getLocalDateKey(now);

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = getLocalDateKey(d);
      const isToday = dateStr === todayStr;
      const entry = activityByDate.get(dateStr);
      const isStudied = Boolean(entry && entry.count > 0);
      const dayNum = d.getDate();

      return {
        label: daysName[i],
        dateStr,
        dayNum,
        isToday,
        isStudied,
        vocabCount: entry?.vocabCount ?? entry?.count ?? 0,
        toeicCount: entry?.toeicCount ?? 0,
      };
    });
  }, [weekActivity]);

  const studiedDaysThisWeekCount = weekDays.filter((d) => d.isStudied).length;
  const streakCount = dashboardMetrics?.studyStreak || 0;
  const streakFreezeCount = dashboardMetrics?.streakFreezeCount ?? 0;
  const frozenDateSet = useMemo(
    () => new Set(dashboardMetrics?.frozenDates ?? []),
    [dashboardMetrics?.frozenDates]
  );
  const freezeUsedForDate = dashboardMetrics?.freezeUsedForDate ?? null;
  const studiedToday = Boolean(
    dashboardMetrics?.studiedToday ||
      (dashboardMetrics?.reviewsToday || 0) > 0 ||
      (dashboardMetrics?.newVocabularyStudiedToday || 0) > 0 ||
      (dashboardMetrics?.toeicAttemptsToday || 0) > 0 ||
      weekDays.some((d) => d.isToday && d.isStudied),
  );
  const streakAtRisk = streakCount > 0 && !studiedToday;
  const toeicTodayCount = dashboardMetrics?.toeicAttemptsToday ?? 0;
  const greetingPrefix = useMemo(() => {
    const hour = new Date(nowMs).getHours();
    if (hour < 12) return 'Chào buổi sáng';
    if (hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  }, [nowMs]);

  const greetingSubcopy = useMemo(() => {
    const hour = new Date(nowMs).getHours();
    if (hour < 12) return 'Thêm một bài học nhỏ nữa để tiến gần mục tiêu TOEIC hôm nay!';
    if (hour < 18) return 'Duy trì đà học tập với Flashcards SRS hoặc 1 ván Game phản xạ nhé.';
    return 'Ôn nhẹ vài phút buổi tối để giữ vững chuỗi học tập của bạn.';
  }, [nowMs]);

  const shortUserName = useMemo(() => {
    if (!resolvedName) return null;
    const trimmed = resolvedName.trim();
    if (!trimmed) return null;
    const parts = trimmed.split(/\s+/);
    return parts.length <= 2 ? trimmed : parts.slice(-2).join(' ');
  }, [resolvedName]);

  const dueCount = dashboardMetrics?.dueVocabulary || 0;
  const totalVocabCount = dashboardMetrics?.totalVocabulary || vocabularies.length;
  const resumeTopicSummary = useMemo(() => {
    if (topics.length === 0) return null;

    const topicById = new Map(topics.map((t) => [t.id, t]));
    let latestTopic: Topic | null = null;
    let latestReviewedMs = -1;

    for (const v of vocabularies) {
      if (!v.last_reviewed_at) continue;
      const parent = topicById.get(v.topic_id);
      if (!parent) continue;
      const ts = new Date(v.last_reviewed_at).getTime();
      if (!Number.isNaN(ts) && ts > latestReviewedMs) {
        latestReviewedMs = ts;
        latestTopic = parent;
      }
    }

    const chosenTopic =
      latestTopic ??
      topics.find((t) => vocabularies.some((v) => v.topic_id === t.id && v.status === 'learning')) ??
      topics.find((t) => vocabularies.some((v) => v.topic_id === t.id)) ??
      topics[0] ??
      null;

    if (!chosenTopic) return null;

    const topicVocabs = vocabularies.filter((v) => v.topic_id === chosenTopic.id);
    const total = topicVocabs.length;
    const mastered = topicVocabs.filter((v) => v.status === 'mastered').length;
    const due = topicVocabs.filter(
      (v) =>
        v.status !== 'mastered' &&
        v.next_review_at &&
        new Date(v.next_review_at).getTime() <= nowMs,
    ).length;
    const percent = total > 0 ? Math.round((mastered / total) * 100) : 0;

    return {
      topic: chosenTopic,
      total,
      mastered,
      due,
      percent,
      hasRecentStudy: latestReviewedMs > 0,
    };
  }, [topics, vocabularies, nowMs]);
  const ringRadius = 46;
  const ringLength = 2 * Math.PI * ringRadius;
  const ringOffset = ringLength * (1 - (isLoadingMetrics ? 0 : newWordsPercent) / 100);
  const skillTiles = [
    { key: 'flashcard', label: 'Flashcards', meta: dueCount > 0 ? `${dueCount} từ đến hạn` : 'Ôn từ vựng', icon: Sparkles, tone: 'violet' as const, bg: 'bg-violet-bg', fg: 'text-violet-fg', onClick: () => onSelectTopicForFlashcard('all', dueCount > 0 ? 'due' : 'all') },
    { key: 'toeic', label: 'Luyện đề ETS', meta: `${toeicTodayCount} phiên hôm nay`, icon: ClipboardCheck, tone: 'sky' as const, bg: 'bg-sky-bg', fg: 'text-sky-fg', onClick: () => onOpenToeicTests?.() },
    { key: 'synonyms', label: 'Từ đồng nghĩa', meta: 'Luyện phản xạ', icon: GitCompareArrows, tone: 'mint' as const, bg: 'bg-mint-bg', fg: 'text-mint-fg', onClick: () => onSelectTopicForSynonyms('all') },
    { key: 'new-set', label: 'Bộ từ mới', meta: 'Tạo bộ sưu tập', icon: PlusCircle, tone: 'peach' as const, bg: 'bg-peach-bg', fg: 'text-peach-fg', onClick: onOpenCollectionModal },
  ];

  return (
    <div className="space-y-5 sm:space-y-6 pb-8 sm:pb-12">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Main column: Hero -> Onboarding (if new) -> Continue Learning -> Quick Skills */}
        <div className="contents min-w-0 xl:block xl:space-y-5">
          {/* Scenic Sakura Hero Banner with 3D Puppy Mascot */}
          <section
            data-dashboard-entrance
            className="relative order-1 overflow-hidden rounded-[2rem] border border-accent/15 bg-gradient-to-br from-[#FFF2F7] via-[#FCE7F3] to-[#FDE6EE] p-5 shadow-card sm:p-7 dark:from-[#2B1726] dark:via-[#221524] dark:to-[#1B1422]"
          >
            {/* Subtle layered sakura-sky landscape depth (pure CSS/SVG, zero layout cost) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 800 260"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-70 dark:opacity-25"
            >
              <circle cx="670" cy="48" r="96" fill="#FFFFFF" fillOpacity="0.45" />
              <circle cx="520" cy="36" r="46" fill="#FFFFFF" fillOpacity="0.32" />
              <path
                d="M0 220 Q 180 175 390 205 T 800 185 L 800 260 L 0 260 Z"
                fill="#F9A8D4"
                fillOpacity="0.22"
              />
              <path
                d="M0 238 Q 260 205 520 228 T 800 212 L 800 260 L 0 260 Z"
                fill="#FFFFFF"
                fillOpacity="0.42"
              />
            </svg>

            <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1 space-y-3.5">
                <div className="flex items-start justify-between gap-3 sm:block">
                  <div className="min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1 text-[11px] font-bold text-accent-text shadow-2xs backdrop-blur-xs">
                        <Sparkles aria-hidden="true" className="size-3.5" />
                        EasyTOEIC · Trung tâm học tập
                      </span>
                      {!isLoadingMetrics && dueCount > 0 && (
                        <span className="rounded-full bg-no-bg px-2.5 py-1 text-[11px] font-bold text-no-text tabular-nums">
                          {dueCount} từ đang chờ ôn
                        </span>
                      )}
                    </div>

                    <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-[1.95rem]">
                      {greetingPrefix}
                      {shortUserName ? (
                        <>
                          , <span className="text-accent-text">{shortUserName}!</span>
                        </>
                      ) : (
                        '!'
                      )}{' '}
                      <span aria-hidden="true" className="inline-block">👋</span>
                    </h1>
                    <p className="max-w-md text-xs leading-relaxed text-ink-2 sm:text-sm">
                      {greetingSubcopy}
                    </p>
                  </div>

                  {/* Mobile inline mascot (never overlaps text or CTA) */}
                  <Pip
                    mood={studiedToday ? 'cheer' : 'happy'}
                    priority
                    className="h-28 w-24 sm:hidden motion-safe:animate-[pip-bob_3.4s_ease-in-out_infinite]"
                  />
                </div>

                <div className="flex flex-col gap-2.5 pt-0.5 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => onSelectTopicForFlashcard('all', dueCount > 0 ? 'due' : 'all')}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-bold text-on-accent shadow-lift transition-all hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-tint"
                  >
                    <Play className="size-4 fill-current" aria-hidden="true" />
                    <span>{dueCount > 0 ? `Ôn ${dueCount} từ đến hạn` : 'Tiếp tục học Flashcards'}</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                  <Link
                    href="/app/games"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface/90 px-5 text-sm font-bold text-ink backdrop-blur-xs transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Gamepad2 className="size-4 text-accent-text" aria-hidden="true" />
                    <span>Khu Game TOEIC</span>
                  </Link>
                </div>
              </div>

              {/* Desktop / Tablet 3D Puppy Mascot */}
              <Pip
                mood={studiedToday ? 'cheer' : 'happy'}
                priority
                className="hidden sm:block sm:h-48 sm:w-38 lg:h-52 lg:w-42 xl:h-56 xl:w-44 motion-safe:animate-[pip-bob_3.4s_ease-in-out_infinite]"
              />
            </div>
          </section>

          {/* Onboarding Quick-Start Checklist (sits gracefully BELOW Hero so first impression stays clean) */}
          {onboardingSlot && (
            <div className="order-2">{onboardingSlot}</div>
          )}

          {/* Continue Learning Card — vibrant 1-tap bar on mobile, rich progress card on desktop */}
          <section
            data-dashboard-entrance
            aria-label="Tiếp tục học"
            className="order-4"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Tiếp tục học</h2>
              <button
                type="button"
                onClick={() => onSelectTopicForFlashcard('all', 'all')}
                className="cursor-pointer text-xs font-bold text-accent-text hover:underline"
              >
                Xem tất cả
              </button>
            </div>

            <div className="rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5">
              <div className="flex items-center gap-3.5 sm:gap-4">
                <IconBadge icon={BookOpen} tone="accent" size={52} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-base font-bold text-ink sm:text-lg">
                      {resumeTopicSummary ? resumeTopicSummary.topic.title : 'Kho từ vựng của bạn'}
                    </p>
                    {resumeTopicSummary?.hasRecentStudy && (
                      <span className="hidden shrink-0 rounded-full bg-tint px-2 py-0.5 text-[10px] font-bold text-accent-text sm:inline-block">
                        Vừa học gần nhất
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-ink-2">
                    {resumeTopicSummary
                      ? `${resumeTopicSummary.total} từ trong học phần · ${resumeTopicSummary.mastered} thành thạo${
                          resumeTopicSummary.due > 0 ? ` · ${resumeTopicSummary.due} đến hạn` : ''
                        }`
                      : totalVocabCount > 0
                      ? `${totalVocabCount} từ trong kho`
                      : 'Chưa có từ nào — nạp bộ mẫu hoặc tạo Excel bằng AI'}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-tint">
                      <div
                        className={isLoadingMetrics ? 'h-full w-full animate-pulse rounded-full bg-tint-2' : 'h-full rounded-full bg-accent transition-[width] duration-500'}
                        style={isLoadingMetrics ? undefined : { width: `${resumeTopicSummary?.percent ?? 0}%` }}
                      />
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-ink-2 sm:text-sm">
                      {isLoadingMetrics ? '–' : `${resumeTopicSummary?.percent ?? 0}%`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSelectTopicForFlashcard(
                      resumeTopicSummary ? resumeTopicSummary.topic.id : 'all',
                      (resumeTopicSummary?.due ?? 0) > 0 ? 'due' : 'all',
                    )
                  }
                  aria-label="Học tiếp"
                  className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-accent text-sm font-bold text-on-accent shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:size-auto sm:min-h-11 sm:px-5"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  <span className="hidden sm:inline">Học tiếp</span>
                </button>
              </div>
            </div>
          </section>

          {/* Build Your Skills — Path Nodes on Mobile, Pastel Skill Tiles on Desktop */}
          <section data-dashboard-entrance aria-label="Luyện tập nhanh" className="order-5">
            <h2 className="mb-3 text-base font-bold text-ink">Luyện tập nhanh</h2>
            <ul className="relative flex items-start justify-between px-1 sm:hidden">
              <span aria-hidden="true" className="absolute inset-x-10 top-7 border-t-2 border-dashed border-tint-2" />
              {skillTiles.map(({ key, label, icon, tone, fg, onClick }) => (
                <li key={`node-${key}`} className="relative w-[4.5rem]">
                  <button type="button" onClick={onClick} className="flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    <IconBadge icon={icon} tone={tone} size={56} />
                    <span className={`text-center text-[11px] font-bold leading-tight ${fg}`}>{label}</span>
                  </button>
                </li>
              ))}
            </ul>
            <ul className="hidden grid-cols-2 gap-3 sm:grid lg:grid-cols-4">
              {skillTiles.map(({ key, label, meta, icon, tone, bg, fg, onClick }) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={onClick}
                    className={`group flex h-full w-full cursor-pointer flex-col items-start gap-3 rounded-3xl p-4 text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${bg}`}
                  >
                    <IconBadge icon={icon} tone={tone} />
                    <span>
                      <span className={`block text-[15px] font-bold ${fg}`}>{label}</span>
                      <span className={`block text-xs font-medium ${fg}`}>{meta}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Side column: Unified Daily Goal + Streak Card & Live Weekly Leaderboard */}
        <aside className="contents min-w-0 xl:block xl:space-y-5">
          {/* Unified Daily Goal + Weekly Streak + Freeze Card (single 7-day calendar across mobile & desktop!) */}
          <section
            data-dashboard-entrance
            className="order-3 rounded-3xl border border-line bg-surface p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                <Target aria-hidden="true" className="size-4 text-accent-text" />
                Mục tiêu hôm nay
              </h2>
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                    isLoadingMetrics
                      ? 'bg-tint text-ink-3'
                      : streakAtRisk
                      ? 'bg-no-bg text-no-text'
                      : streakCount > 0
                      ? 'bg-ok-bg text-ok-text'
                      : 'bg-tint text-accent-text'
                  }`}
                >
                  {isLoadingMetrics ? (
                    <span className="inline-block h-3 w-14 animate-pulse rounded bg-tint-2" aria-hidden="true" />
                  ) : streakAtRisk ? (
                    '⏳ Chưa học hôm nay'
                  ) : streakCount > 0 ? (
                    '✓ Đã giữ chuỗi'
                  ) : (
                    'Bắt đầu chuỗi mới'
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleOpenGoalModal}
                  title="Cài đặt mục tiêu hàng ngày"
                  aria-label="Cài đặt mục tiêu hàng ngày"
                  className="cursor-pointer rounded-full p-1.5 text-ink-3 transition-colors hover:bg-tint hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Settings aria-hidden="true" className="size-4" />
                </button>
              </div>
            </div>

            {/* Ring + Daily New Words + Streak Summary */}
            <div className="mt-4 flex items-center gap-4">
              <div className="relative size-24 shrink-0" aria-hidden="true">
                <svg viewBox="0 0 112 112" className="size-full -rotate-90">
                  <circle cx="56" cy="56" r={ringRadius} fill="none" strokeWidth="10" className="stroke-tint" />
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    strokeWidth="10"
                    strokeLinecap="round"
                    className="stroke-accent transition-[stroke-dashoffset] duration-700"
                    strokeDasharray={ringLength}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute inset-0 flex flex-col items-center justify-center">
                  <Flame className="size-4 fill-current text-accent" />
                  <span className="text-base font-extrabold tabular-nums text-ink">
                    {isLoadingMetrics ? '–' : `${newWordsPercent}%`}
                  </span>
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div aria-label="Từ mới hôm nay" aria-busy={isLoadingMetrics}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-2">Từ mới hôm nay</span>
                    {isLoadingMetrics ? (
                      <span className="inline-block h-4 w-12 animate-pulse rounded bg-tint" aria-hidden="true" />
                    ) : (
                      <span className="text-sm font-extrabold tabular-nums text-ink">
                        {newWordsCount}
                        <span className="text-xs font-bold text-ink-3">/{dailyGoal}</span>
                      </span>
                    )}
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-tint">
                    <div
                      data-dashboard-progress
                      style={{ width: isLoadingMetrics ? '100%' : `${newWordsPercent}%` }}
                      className={isLoadingMetrics ? 'h-full animate-pulse rounded-full bg-tint-2' : 'h-full rounded-full bg-accent transition-all duration-500'}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ink tabular-nums">
                    <Flame aria-hidden="true" className="size-3.5 fill-current text-accent" />
                    {isLoadingMetrics ? '–' : `${streakCount} ngày`}
                  </span>
                  {!isLoadingMetrics && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full bg-sky-bg px-2 py-0.5 text-[11px] font-bold text-sky-fg tabular-nums"
                      title="Freeze giữ chuỗi khi lỡ một ngày (mỗi 7 ngày chuỗi được tặng +1, tối đa 3)"
                    >
                      <Snowflake aria-hidden="true" className="size-3" />
                      {streakFreezeCount} Freeze
                    </span>
                  )}
                </div>

                <p className="text-[11px] leading-snug text-ink-2">
                  {isLoadingMetrics ? (
                    <span className="inline-block h-3 w-36 animate-pulse rounded bg-tint" aria-hidden="true" />
                  ) : freezeUsedForDate ? (
                    '❄️ Đã tự động dùng 1 Freeze giữ chuỗi hôm qua.'
                  ) : streakAtRisk ? (
                    `Học hôm nay để giữ vững chuỗi ${streakCount} ngày!`
                  ) : streakCount > 0 ? (
                    'Phong độ tuyệt vời! Tiếp tục duy trì nhé.'
                  ) : (
                    'Học 1 từ hoặc 1 đề hôm nay để mở chuỗi!'
                  )}
                </p>
              </div>
            </div>

            {/* Single Unified 7-Day Tracker (Mon -> Sun) */}
            <div className="mt-4 border-t border-line pt-3.5" aria-label="Lịch tuần này" aria-busy={isLoadingWeekActivity}>
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-ink-2">
                <span>Lịch tuần này</span>
                <span className="tabular-nums text-accent-text">
                  {isLoadingWeekActivity ? (
                    <span className="inline-block h-3 w-6 animate-pulse rounded bg-tint" aria-hidden="true" />
                  ) : (
                    `${studiedDaysThisWeekCount}/7 ngày`
                  )}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {weekDays.map((day) => {
                  const isFrozen = !day.isStudied && frozenDateSet.has(day.dateStr);
                  const tooltip = day.isStudied
                    ? `${day.label} (${day.dateStr}): ${day.vocabCount} lượt từ vựng · ${day.toeicCount} đề TOEIC`
                    : isFrozen
                    ? `${day.label} (${day.dateStr}): Đã dùng Freeze giữ chuỗi`
                    : `${day.label} (${day.dateStr}): Chưa học`;
                  return (
                    <div key={day.dateStr} title={tooltip} aria-label={tooltip} role="img" className="flex flex-col items-center gap-1">
                      <span className="text-[10px] font-semibold text-ink-3">{day.label}</span>
                      <span
                        className={`flex size-8 items-center justify-center rounded-full text-[11px] font-bold tabular-nums transition-colors ${
                          isLoadingWeekActivity
                            ? 'animate-pulse bg-tint'
                            : day.isStudied
                            ? 'bg-accent text-on-accent'
                            : isFrozen
                            ? 'bg-sky-bg text-sky-fg'
                            : day.isToday
                            ? 'border-2 border-accent text-accent-text'
                            : 'border border-line text-ink-3'
                        }`}
                      >
                        {isLoadingWeekActivity ? null : day.isStudied ? (
                          <Check aria-hidden="true" className="size-4" strokeWidth={3} />
                        ) : isFrozen ? (
                          <Snowflake aria-hidden="true" className="size-3.5" />
                        ) : (
                          day.dayNum
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compact Today Review & TOEIC Strip */}
            <div className="mt-4 space-y-2 border-t border-line pt-3.5">
              <button
                type="button"
                onClick={() => onSelectTopicForFlashcard('all', 'due')}
                className="flex w-full cursor-pointer items-center justify-between rounded-2xl bg-tint px-3.5 py-2.5 text-left transition-colors hover:bg-tint-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="inline-flex items-center gap-2 text-xs font-bold text-ink">
                  <Clock aria-hidden="true" className="size-3.5 text-accent-text" />
                  Ôn tập hôm nay
                </span>
                {isLoadingMetrics ? (
                  <span className="inline-block h-4 w-12 animate-pulse rounded bg-tint-2" aria-hidden="true" />
                ) : (
                  <span className="text-xs font-extrabold tabular-nums text-ink">
                    {unlimitedReview
                      ? `${dashboardMetrics?.uniqueVocabularyStudiedToday || 0}`
                      : `${dashboardMetrics?.uniqueVocabularyStudiedToday || 0}/${dailyReviewLimit}`}
                    <span className="ml-1 font-semibold text-ink-2">từ</span>
                  </span>
                )}
              </button>

              <div className="flex items-center justify-between gap-2 rounded-2xl bg-sky-bg px-3.5 py-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-sky-fg">
                  <ClipboardCheck className="size-3.5 shrink-0" aria-hidden="true" />
                  Luyện đề TOEIC: <strong className="tabular-nums">{toeicTodayCount} phiên</strong>
                </span>
                {onOpenToeicTests && (
                  <button
                    type="button"
                    onClick={onOpenToeicTests}
                    className="cursor-pointer font-extrabold text-sky-fg hover:underline"
                  >
                    Vào phòng đề →
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Live Weekly Leaderboard (Top 5 with real avatars — mirrors Lingora right column) */}
          <div className="order-6">
            <DashboardMiniLeaderboard />
          </div>
        </aside>
      </div>

      {progressUserId && <DashboardProgressPanel userId={progressUserId} />}

      {/* Detail Views Overlay (If clicked 'Xem chi tiết') */}
      {activeDetailView === 'pending' && (
        <div className="p-4 sm:p-6 rounded-[20px] sm:rounded-[32px] bg-surface border border-line shadow-2xs space-y-4 sm:space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <button
              onClick={() => { setActiveDetailView(null); setDetailSearchTerm(''); }}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-tint border border-line text-ink-2 hover:text-accent-text hover:bg-tint-2 text-xs font-bold transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Quay lại</span>
            </button>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-sky-bg flex items-center justify-center text-sky-fg shadow-xs shrink-0">
              <Calendar className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-ink">
                Từ chưa đến hạn
              </h2>
              <p className="text-xs text-ink-2 font-medium">
                {pendingItems.length} từ đang chờ ôn tập
              </p>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <input
              type="text"
              placeholder="Tìm từ vựng trong danh sách..."
              value={detailSearchTerm}
              onChange={(e) => setDetailSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-surface border border-line rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="bg-surface rounded-[20px] sm:rounded-[24px] border border-line overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[500px]">
                <thead className="bg-canvas-2 border-b border-line text-ink-2 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Từ</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Nghĩa</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">Thời gian tới hạn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {pendingItems.map((item) => (
                    <tr key={item.id} className="hover:bg-canvas-2/50 transition-colors">
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 font-bold text-ink">
                        {item.word}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-ink-2 font-medium">
                        {item.meaning}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-right font-medium">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-bg text-sky-fg font-semibold text-[11px]">
                          <Clock className="w-3 h-3" />
                          {item.due_in}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeDetailView === 'mastered' && (
        <div className="p-4 sm:p-6 rounded-[20px] sm:rounded-[32px] bg-surface border border-line shadow-2xs space-y-4 sm:space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <button
              onClick={() => { setActiveDetailView(null); setDetailSearchTerm(''); }}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-tint border border-line text-ink-2 hover:text-accent-text hover:bg-tint-2 text-xs font-bold transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Quay lại</span>
            </button>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-ok-bg flex items-center justify-center text-ok-text shadow-xs shrink-0">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-ink">
                Từ đã thành thạo
              </h2>
              <p className="text-xs text-ink-2 font-medium">
                {masteredItems.length} từ đã thành thạo
              </p>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <input
              type="text"
              placeholder="Tìm từ vựng..."
              value={detailSearchTerm}
              onChange={(e) => setDetailSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-surface border border-line rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="bg-surface rounded-[20px] sm:rounded-[24px] border border-line overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[650px]">
                <thead className="bg-canvas-2 border-b border-line text-ink-2 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Từ</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Nghĩa</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">IPA</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Ngày thành thạo</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {masteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-canvas-2/50 transition-colors">
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 font-bold text-ink">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handlePlayAudio(item.word)}
                            title="Nghe phát âm"
                            aria-label="Nghe phát âm"
                            className="p-1 rounded-lg text-ink-3 hover:text-accent-text hover:bg-tint transition-colors cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <span>{item.word}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-ink-2 font-medium">
                        {item.meaning}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-ink-3 font-mono text-[11px]">
                        {item.ipa || '-'}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-ink-2 font-medium text-[11px]">
                        {item.mastered_date}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">
                        <button
                          onClick={() => {
                            setRelearnConfirmModal({
                              isOpen: true,
                              vocabId: item.id,
                              vocabWord: item.word,
                            });
                            setRelearnError(null);
                          }}
                          disabled={isRelearnSubmitting}
                          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-line bg-surface hover:bg-tint text-ink-2 hover:text-accent-text font-bold text-[11px] transition-all cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Học lại</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeDetailView === 'difficult' && (
        <div className="p-4 sm:p-6 rounded-[20px] sm:rounded-[32px] bg-surface border border-line shadow-2xs space-y-4 sm:space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <button
              onClick={() => { setActiveDetailView(null); setDetailSearchTerm(''); }}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-tint border border-line text-ink-2 hover:text-accent-text hover:bg-tint-2 text-xs font-bold transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Quay lại</span>
            </button>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-tint flex items-center justify-center text-no-text shadow-xs shrink-0">
              <Brain className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-ink">
                Từ vựng khó nhớ
              </h2>
              <p className="text-xs text-ink-2 font-medium">
                {difficultItems.length} từ khó nhớ
              </p>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <input
              type="text"
              placeholder="Tìm từ vựng..."
              value={detailSearchTerm}
              onChange={(e) => setDetailSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-surface border border-line rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="bg-surface rounded-[20px] sm:rounded-[24px] border border-line overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[650px]">
                <thead className="bg-canvas-2 border-b border-line text-ink-2 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Từ</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Nghĩa</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">IPA</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Số lần quên</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {difficultItems.map((item) => (
                    <tr key={item.id} className="hover:bg-canvas-2/50 transition-colors">
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 font-bold text-ink">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handlePlayAudio(item.word)}
                            title="Nghe phát âm"
                            aria-label="Nghe phát âm"
                            className="p-1 rounded-lg text-ink-3 hover:text-accent-text hover:bg-tint transition-colors cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <span>{item.word}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-ink-2 font-medium">
                        {item.meaning}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-ink-3 font-mono text-[11px]">
                        {item.ipa || '-'}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 font-semibold text-no-text">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tint text-no-text text-[11px]">
                          {item.fail_count} lần
                        </span>
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">
                        <button
                          onClick={() => onSelectTopicForFlashcard('all')}
                          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-accent hover:bg-accent-hover text-on-accent font-bold text-[11px] transition-all cursor-pointer shadow-2xs hover:opacity-95"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Luyện tập</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Deduplicated Vocabulary Mastery Overview */}
      {activeDetailView === null && (
        <section className="space-y-4" role="status" aria-live="polite" aria-busy={isLoadingMetrics}>
          {/* Compact overall vocabulary bar */}
          <div className="rounded-3xl border border-line bg-surface p-5 shadow-[0_6px_20px_rgba(236,72,153,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-tint text-accent-text">
                  <Layers className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-ink">Kho từ vựng của bạn</h2>
                  <p className="text-xs text-ink-2">
                    {isLoadingMetrics
                      ? 'Đang tải thống kê…'
                      : `Tổng ${dashboardMetrics?.totalVocabulary || 0} từ · ${(dashboardMetrics?.masteredVocabulary || 0) + (dashboardMetrics?.learningVocabulary || 0)} từ đã học`}
                  </p>
                </div>
              </div>
              {!isLoadingMetrics && (
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-ok-text">
                    <span className="h-2.5 w-2.5 rounded-full bg-ok-dot" />
                    Thành thạo: {dashboardMetrics?.masteredVocabulary || 0}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-accent-text">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    Đang học: {dashboardMetrics?.learningVocabulary || 0}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-ink-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-tint-2" />
                    Chưa học: {dashboardMetrics?.newVocabulary || 0}
                  </span>
                </div>
              )}
            </div>

            {!isLoadingMetrics && (dashboardMetrics?.totalVocabulary || 0) > 0 && (
              <div className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full bg-tint">
                <div
                  className="h-full bg-ok-dot transition-all"
                  style={{
                    width: `${Math.round(((dashboardMetrics?.masteredVocabulary || 0) / (dashboardMetrics?.totalVocabulary || 1)) * 100)}%`,
                  }}
                />
                <div
                  className="h-full bg-accent transition-all"
                  style={{
                    width: `${Math.round(((dashboardMetrics?.learningVocabulary || 0) / (dashboardMetrics?.totalVocabulary || 1)) * 100)}%`,
                  }}
                />
              </div>
            )}
          </div>

          {/* Unified 4 Interactive Action Cards (replaces duplicate 4 mini-cards + 4 rows) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Card 1: Cần ôn ngay */}
            <div
              data-dashboard-stat
              className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-5 shadow-2xs transition-all hover:border-violet-fg/30 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-ink-2">Cần ôn ngay</p>
                  {isLoadingMetrics ? (
                    <div className="mt-1.5 h-8 w-16 rounded bg-tint-2 animate-pulse" aria-hidden="true" />
                  ) : (
                    <p className="mt-1 text-3xl font-black text-violet-fg tabular-nums">
                      {dashboardMetrics?.dueVocabulary || 0}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] font-medium text-ink-2">Từ đã đến hạn ôn tập</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-bg text-violet-fg">
                  <Clock className="h-5 w-5" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectTopicForFlashcard('all', 'due')}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-accent hover:bg-accent-hover px-3 text-xs font-bold text-on-accent shadow-xs transition hover:opacity-95 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Ôn tập ngay
              </button>
            </div>

            {/* Card 2: Chưa đến hạn */}
            <div
              data-dashboard-stat
              className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-5 shadow-2xs transition-all hover:border-sky-fg/30 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-ink-2">Chưa đến hạn</p>
                  <p className="mt-1 text-3xl font-black text-sky-fg tabular-nums">
                    {pendingLearningVocabs.length}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-ink-2">Từ đang trong chu kỳ nhớ</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-bg text-sky-fg">
                  <Calendar className="h-5 w-5" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailView('pending')}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-3 text-xs font-bold text-ink-2 transition hover:bg-tint hover:text-accent-text cursor-pointer"
              >
                Xem chi tiết
              </button>
            </div>

            {/* Card 3: Đã thành thạo */}
            <div
              data-dashboard-stat
              className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-5 shadow-2xs transition-all hover:border-ok-text/30 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-ink-2">Đã thành thạo</p>
                  {isLoadingMetrics ? (
                    <div className="mt-1.5 h-8 w-16 rounded bg-tint-2 animate-pulse" aria-hidden="true" />
                  ) : (
                    <p className="mt-1 text-3xl font-black text-ok-text tabular-nums">
                      {dashboardMetrics?.masteredVocabulary || 0}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] font-medium text-ink-2">Từ đã thuộc vững</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-ok-bg text-ok-text">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailView('mastered')}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-3 text-xs font-bold text-ink-2 transition hover:bg-tint hover:text-accent-text cursor-pointer"
              >
                Xem chi tiết
              </button>
            </div>

            {/* Card 4: Từ khó nhớ */}
            <div
              data-dashboard-stat
              className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-5 shadow-2xs transition-all hover:border-no-text/30 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-ink-2">Từ vựng khó nhớ</p>
                  {isLoadingMetrics ? (
                    <div className="mt-1.5 h-8 w-16 rounded bg-tint-2 animate-pulse" aria-hidden="true" />
                  ) : (
                    <p className="mt-1 text-3xl font-black text-no-text tabular-nums">
                      {dashboardMetrics?.difficultVocabulary || 0}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] font-medium text-ink-2">Từ thường hay quên</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-no-bg text-no-text">
                  <Brain className="h-5 w-5" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailView('difficult')}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-3 text-xs font-bold text-ink-2 transition hover:bg-tint hover:text-accent-text cursor-pointer"
              >
                Xem chi tiết
              </button>
            </div>
          </div>
        </section>
      )}


      {/* MODAL: Cài đặt mục tiêu hàng ngày */}
      {isGoalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn"
          onClick={() => setIsGoalModalOpen(false)}
        >
          <div
            className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto bg-surface border border-line rounded-[20px] sm:rounded-[28px] p-4 sm:p-6 space-y-4 sm:space-y-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="daily-goal-modal-title"
          >

            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 id="daily-goal-modal-title" className="text-base sm:text-lg font-extrabold text-ink flex items-center gap-2">
                  <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-accent-text shrink-0" />
                  <span>Cài đặt mục tiêu hàng ngày</span>
                </h3>
                <p className="text-xs text-ink-2">
                  Thiết lập số từ mới và ôn tập mỗi ngày
                </p>
              </div>
              <button
                onClick={() => setIsGoalModalOpen(false)}
                aria-label="Đóng"
                className="p-2 sm:p-2.5 rounded-full bg-tint hover:bg-tint-2-2 text-ink-2 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Controls */}
            <div className="space-y-4 sm:space-y-5 text-xs">
              {/* Field 1: Số từ mới mỗi ngày */}
              <div className="space-y-2">
                <label htmlFor="daily-goal-input" className="block font-bold text-ink">
                  Số từ mới mỗi ngày
                </label>
                <input
                  id="daily-goal-input"
                  type="number"
                  min={1}
                  max={100}
                  value={tempGoal}
                  onChange={(e) => setTempGoal(parseInt(e.target.value, 10) || 0)}
                  className="w-full p-2.5 sm:p-3 bg-canvas-2 border border-line rounded-xl font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <p className="text-[11px] text-ink-3">Giới hạn 1-100 từ</p>
              </div>

              {/* Field 2: Giới hạn ôn tập */}
              <div className="space-y-2.5 pt-2 border-t border-line">
                <div className="flex items-center justify-between">
                  <label htmlFor="unlimited-review-toggle" className="font-bold text-ink">
                    Giới hạn ôn tập
                  </label>

                  {/* Toggle switch */}
                  <button
                    id="unlimited-review-toggle"
                    type="button"
                    onClick={() => setTempUnlimited(!tempUnlimited)}
                    aria-label={tempUnlimited ? 'Tắt chế độ không giới hạn' : 'Bật chế độ không giới hạn'}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      tempUnlimited ? 'bg-accent' : 'bg-tint-2'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
                        tempUnlimited ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-ink-2 font-medium text-[11px]">
                  {tempUnlimited && (
                    <span className="text-accent-text font-bold">✓</span>
                  )}
                  <span>
                    {tempUnlimited ? 'Không giới hạn số từ ôn tập' : 'Có giới hạn số từ ôn tập'}
                  </span>
                </div>

                {/* Daily Review Limit Input (shown when limited mode is active) */}
                {!tempUnlimited && (
                  <div className="mt-3 space-y-2">
                    <label htmlFor="daily-review-limit-input" className="block text-[11px] font-semibold text-ink-2">
                      Số từ ôn tập tối đa mỗi ngày
                    </label>
                    <input
                      id="daily-review-limit-input"
                      type="number"
                      min={1}
                      max={999}
                      value={tempReviewLimit}
                      onChange={(e) => setTempReviewLimit(parseInt(e.target.value, 10) || 0)}
                      className="w-full p-2.5 sm:p-3 bg-canvas-2 border border-line rounded-xl font-bold text-ink text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-accent"
                      placeholder="20"
                    />
                    <p className="text-[10px] text-ink-3">Giới hạn 1-999 từ</p>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <button
                onClick={() => setIsGoalModalOpen(false)}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-tint text-ink-2 font-bold hover:bg-tint-2 transition-colors cursor-pointer text-xs sm:text-sm"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveGoalSettings}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-on-accent font-bold hover:opacity-95 shadow-2xs transition-all cursor-pointer text-xs sm:text-sm"
              >
                Lưu
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL: Relearn Confirmation */}
      {relearnConfirmModal.isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn"
          onClick={() => {
            if (!isRelearnSubmitting) {
              setRelearnConfirmModal({ isOpen: false, vocabId: '', vocabWord: '' });
            }
          }}
        >
          <div
            className="relative w-full max-w-md bg-surface border border-line rounded-[20px] sm:rounded-[28px] p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="relearn-modal-title"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 id="relearn-modal-title" className="text-base sm:text-lg font-extrabold text-ink flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 text-accent-text shrink-0" />
                  <span>Xác nhận học lại</span>
                </h3>
                <p className="text-xs text-ink-2">
                  Bạn có chắc muốn học lại từ này?
                </p>
              </div>
              <button
                onClick={() => {
                  if (!isRelearnSubmitting) {
                    setRelearnConfirmModal({ isOpen: false, vocabId: '', vocabWord: '' });
                  }
                }}
                disabled={isRelearnSubmitting}
                aria-label="Đóng"
                className="p-2 sm:p-2.5 rounded-full bg-tint hover:bg-tint-2-2 text-ink-2 transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 rounded-2xl bg-canvas-2 border border-line space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-surface flex items-center justify-center text-accent-text shadow-xs shrink-0">
                  <Volume2 className="w-4 h-4" />
                </div>
                <p className="font-bold text-ink text-sm">
                  {relearnConfirmModal.vocabWord}
                </p>
              </div>
              <div className="text-xs text-ink-2 leading-relaxed pl-10">
                Từ này sẽ được chuyển về danh sách <span className="font-bold text-accent-text">&quot;Đang học&quot;</span> với lịch ôn tập mới. Bạn sẽ thấy từ này trong phần <span className="font-bold">&quot;Từ cần ôn ngay&quot;</span> hoặc <span className="font-bold">&quot;Từ chưa đến hạn&quot;</span>.
              </div>
            </div>

            {/* Error Message */}
            {relearnError && (
              <div className="p-3.5 rounded-2xl bg-tint border border-no-text text-no-text text-xs font-bold flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{relearnError}</span>
                </div>
                <button
                  onClick={() => setRelearnError(null)}
                  className="text-no-text hover:text-ink cursor-pointer"
                  aria-label="Đóng thông báo lỗi"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <button
                onClick={() => {
                  if (!isRelearnSubmitting) {
                    setRelearnConfirmModal({ isOpen: false, vocabId: '', vocabWord: '' });
                  }
                }}
                disabled={isRelearnSubmitting}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-tint text-ink-2 font-bold hover:bg-tint-2 transition-colors cursor-pointer text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Hủy
              </button>
              <button
                onClick={handleRelearnVocab}
                disabled={isRelearnSubmitting}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-on-accent font-bold hover:opacity-95 shadow-2xs transition-all cursor-pointer text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isRelearnSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isRelearnSubmitting ? 'Đang xử lý...' : 'Xác nhận'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Toast */}
      {relearnSuccess && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md animate-fadeIn">
          <div className="p-4 rounded-2xl bg-ok-bg border border-ok-text text-ok-text shadow-2xl flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-surface flex items-center justify-center text-ok-text shrink-0 shadow-xs">
              <Check className="w-4 h-4" />
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-sm font-bold">Thành công!</p>
              <p className="text-xs leading-relaxed">{relearnSuccess}</p>
            </div>
            <button
              onClick={() => setRelearnSuccess(null)}
              className="text-ok-text hover:text-ok-text cursor-pointer shrink-0"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
