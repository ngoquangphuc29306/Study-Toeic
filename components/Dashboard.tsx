'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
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
import gsap from 'gsap';
import { motionTokens } from '../lib/animation/motionTokens';
import { usePrefersReducedMotion } from '../hooks/use-prefers-reduced-motion';
import { getLocalDateKey } from '../lib/date/localDate';

interface DashboardProps {
  userId: string | null;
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
  onUpdateProgress?: (
    vocabId: string,
    status: 'learning' | 'mastered',
    rating?: SrsRating,
    idempotencyKey?: string
  ) => Promise<RatingResult>;
}

export const Dashboard: React.FC<DashboardProps> = ({
  userId,
  vocabularies,
  dashboardMetrics,
  weekActivity,
  isLoadingMetrics,
  isLoadingWeekActivity = isLoadingMetrics,
  onSelectTopicForFlashcard,
  onSelectTopicForSynonyms,
  onOpenToeicTests,
  onOpenCollectionModal,
  onUpdateProgress,
}) => {
  // Parent owns dashboard metrics and refreshes them with vocabulary changes.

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
  const dashboardRef = useRef<HTMLDivElement>(null);
  const hasAnimatedDashboardRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (isLoadingMetrics || hasAnimatedDashboardRef.current || !dashboardRef.current) return;

    hasAnimatedDashboardRef.current = true;
    const ctx = gsap.context(() => {
      const entranceTargets = dashboardRef.current?.querySelectorAll<HTMLElement>('[data-dashboard-entrance]');
      const statTargets = dashboardRef.current?.querySelectorAll<HTMLElement>('[data-dashboard-stat]');
      const progressTarget = dashboardRef.current?.querySelector<HTMLElement>('[data-dashboard-progress]');

      if (!entranceTargets || !statTargets) return;

      if (prefersReducedMotion) {
        gsap.set([...entranceTargets, ...statTargets], { clearProps: 'all' });
        if (progressTarget) gsap.set(progressTarget, { clearProps: 'transform,transformOrigin' });
        return;
      }

      const timeline = gsap.timeline({
        defaults: {
          duration: motionTokens.duration.normal,
          ease: motionTokens.ease.standard,
        },
      });

      timeline
        .fromTo(
          entranceTargets,
          { autoAlpha: 0, y: motionTokens.distance.medium },
          { autoAlpha: 1, y: 0 }
        )
        .fromTo(
          statTargets,
          { autoAlpha: 0, y: motionTokens.distance.small },
          { autoAlpha: 1, y: 0, stagger: 0.04 },
          '-=0.12'
        );

      if (progressTarget) {
        timeline.fromTo(
          progressTarget,
          { scaleX: 0, transformOrigin: 'left center' },
          { scaleX: 1, duration: motionTokens.duration.slow, ease: motionTokens.ease.emphasized },
          '-=0.16'
        );
      }
    }, dashboardRef);

    return () => ctx.revert();
  }, [isLoadingMetrics, prefersReducedMotion]);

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
  const greetingText = useMemo(() => {
    const hour = new Date(nowMs).getHours();
    if (hour < 12) return 'Chào buổi sáng! Sẵn sàng chinh phục TOEIC hôm nay?';
    if (hour < 18) return 'Chào buổi chiều! Duy trì đà học tập của bạn nhé!';
    return 'Chào buổi tối! Ôn nhẹ vài phút để giữ chuỗi học tập nhé!';
  }, [nowMs]);

  return (
    <div ref={dashboardRef} className="space-y-5 sm:space-y-8 pb-8 sm:pb-12">
      {/* ThinkUI Studyhall-inspired 2-Column Focal Hub: Continue Learning (Left) + This Week Streak (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Left Primary Focal Card: Resume Learning */}
        <div
          data-dashboard-entrance
          className="lg:col-span-7 flex flex-col justify-between rounded-3xl border border-[#FBCFE8] bg-white p-6 sm:p-7 shadow-[0_10px_30px_rgba(236,72,153,0.07)]"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-1 text-[11px] font-extrabold text-[#9D174D]">
                {/* Animated SMIL Report Icon — Material Line Icons / line-md (MIT, via ThinkUI MCP) */}
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  className="text-[#EC4899]"
                >
                  <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                    <path strokeDasharray="64" strokeWidth="2" d="M13 3l6 6v12h-14v-18h8">
                      <animate fill="freeze" attributeName="stroke-dashoffset" dur="0.6s" values="64;0" />
                    </path>
                    <path strokeDasharray="14" strokeDashoffset="14" d="M12.5 3v5.5h6.5">
                      <animate fill="freeze" attributeName="stroke-dashoffset" begin="0.7s" dur="0.2s" to="0" />
                    </path>
                    <path strokeDasharray="6" strokeDashoffset="6" strokeWidth="2" d="M9 17v-3">
                      <animate fill="freeze" attributeName="stroke-dashoffset" begin="0.9s" dur="0.2s" to="0" />
                    </path>
                    <path strokeDasharray="6" strokeDashoffset="6" strokeWidth="2" d="M12 17v-4">
                      <animate fill="freeze" attributeName="stroke-dashoffset" begin="1.1s" dur="0.2s" to="0" />
                    </path>
                    <path strokeDasharray="8" strokeDashoffset="8" strokeWidth="2" d="M15 17v-5">
                      <animate fill="freeze" attributeName="stroke-dashoffset" begin="1.3s" dur="0.2s" to="0" />
                    </path>
                  </g>
                </svg>
                <span>EasyTOEIC · Trung tâm học tập</span>
              </span>

              {!isLoadingMetrics && (dashboardMetrics?.dueVocabulary || 0) > 0 && (
                <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-600 tabular-nums">
                  {dashboardMetrics?.dueVocabulary} từ đang chờ ôn
                </span>
              )}
            </div>

            <div>
              <h1 className="text-xl sm:text-2xl lg:text-[28px] font-black tracking-tight text-[#2D1B24] leading-snug">
                {greetingText}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-[#6B5560]">
                Ôn từ đến hạn trước, sau đó luyện phản xạ nhanh bằng 8 Game TOEIC hoặc làm đề ETS.
              </p>
            </div>

            {/* Primary Resume CTA + Game Hub CTA */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectTopicForFlashcard('all', (dashboardMetrics?.dueVocabulary || 0) > 0 ? 'due' : 'all')}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-5 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(236,72,153,0.28)] transition hover:from-[#DB2777] hover:to-[#EC4899] cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" aria-hidden="true" />
                <span>
                  {(dashboardMetrics?.dueVocabulary || 0) > 0
                    ? `Ôn ${dashboardMetrics?.dueVocabulary} từ đến hạn`
                    : 'Bắt đầu ôn Flashcards'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <Link
                href="/app?tab=games"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#FBCFE8] bg-[#FFF9FB] px-5 text-sm font-extrabold text-[#9D174D] transition hover:border-[#F472B6] hover:bg-[#FFF1F2]"
              >
                <Gamepad2 className="w-4 h-4 text-[#EC4899]" aria-hidden="true" />
                <span>Khu Game TOEIC</span>
              </Link>
            </div>
          </div>

          {/* Quiet Supporting Quick-Action Strip */}
          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#FCE7F3] pt-4">
            <button
              type="button"
              onClick={() => onOpenToeicTests?.()}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFFBFD] px-2.5 py-2.5 text-xs font-bold text-[#493B42] transition hover:border-sky-300 hover:bg-sky-50/50 hover:text-sky-800 cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span className="truncate">Luyện đề ETS</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTopicForSynonyms('all')}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFFBFD] px-2.5 py-2.5 text-xs font-bold text-[#493B42] transition hover:border-violet-300 hover:bg-violet-50/50 hover:text-violet-800 cursor-pointer"
            >
              <GitCompareArrows className="w-3.5 h-3.5 text-violet-600 shrink-0" aria-hidden="true" />
              <span className="truncate">Từ đồng nghĩa</span>
            </button>
            <button
              type="button"
              onClick={onOpenCollectionModal}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFFBFD] px-2.5 py-2.5 text-xs font-bold text-[#493B42] transition hover:border-[#F472B6] hover:bg-[#FFF1F2] hover:text-[#9D174D] cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5 text-[#EC4899] shrink-0" aria-hidden="true" />
              <span className="truncate">Bộ từ mới</span>
            </button>
          </div>
        </div>

        {/* Right Supporting Card: High-Contrast Weekly Streak (Deep Plum #2D1B24) */}
        <div
          data-dashboard-entrance
          className="lg:col-span-5 flex flex-col justify-between space-y-4 rounded-3xl bg-[#2D1B24] p-6 text-white shadow-[0_14px_34px_rgba(45,27,36,0.2)]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 font-extrabold text-base">
              <div className="w-9 h-9 rounded-2xl bg-white/10 flex items-center justify-center text-amber-300 shrink-0">
                <Flame className="w-5 h-5 fill-amber-400 text-amber-400" />
              </div>
              <span>Chuỗi tuần này</span>
            </div>
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
              isLoadingMetrics
                ? 'bg-white/10 text-white/60'
                : streakAtRisk
                ? 'bg-amber-400/20 text-amber-200'
                : streakCount > 0
                ? 'bg-emerald-400/20 text-emerald-200'
                : 'bg-white/10 text-pink-100/80'
            }`}>
              {isLoadingMetrics
                ? <span className="inline-block h-3 w-16 rounded bg-white/20 animate-pulse" aria-hidden="true" />
                : streakAtRisk
                ? '⏳ Chưa học hôm nay'
                : streakCount > 0
                ? '✓ Đã giữ chuỗi'
                : 'Bắt đầu chuỗi mới'}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              {isLoadingMetrics ? (
                <div className="h-11 w-16 rounded-lg bg-white/15 animate-pulse" aria-hidden="true" />
              ) : (
                <span className="text-4xl sm:text-5xl font-black text-white tracking-tight tabular-nums">
                  {streakCount}
                </span>
              )}
              <span className="text-sm font-bold text-pink-200/80">ngày liên tiếp</span>
            </div>
            <p className="text-xs text-pink-100/75 font-medium leading-relaxed">
              {isLoadingMetrics
                ? <span className="inline-block h-3 w-48 rounded bg-white/15 animate-pulse" aria-hidden="true" />
                : freezeUsedForDate
                ? `❄️ Đã tự động dùng 1 Freeze để giữ chuỗi cho ngày hôm qua. Học hôm nay để nối tiếp!`
                : streakAtRisk
                ? `Học ít nhất 1 từ hoặc 1 bài luyện đề hôm nay để giữ vững chuỗi ${streakCount} ngày!`
                : streakCount > 0
                ? `Hôm nay: ${(dashboardMetrics?.uniqueVocabularyStudiedToday || 0) + newWordsCount} từ vựng · ${toeicTodayCount} phiên đề TOEIC.`
                : 'Học từ vựng hoặc nộp 1 bài luyện đề TOEIC hôm nay để bắt đầu chuỗi!'}
            </p>
            {!isLoadingMetrics && (
              <div className="pt-1 flex items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/15 border border-sky-300/25 px-2.5 py-0.5 text-[11px] font-bold text-sky-200"
                  title="Mỗi 7 ngày chuỗi liên tiếp được tặng +1 Freeze (tối đa 3)"
                >
                  <Snowflake className="w-3 h-3 text-sky-300" />
                  <span className="tabular-nums">{streakFreezeCount} Freeze</span>
                  <span className="text-sky-200/70 font-medium">· giữ chuỗi khi lỡ 1 ngày</span>
                </span>
              </div>
            )}
          </div>

          {/* Weekly Tracker Strip (Mon -> Sun) */}
          <div className="pt-3 border-t border-white/10" aria-label="Lịch tuần này" aria-busy={isLoadingWeekActivity}>
            <div className="flex items-center justify-between text-[11px] font-bold text-pink-100/70 mb-2">
              <span>Lịch tuần này</span>
              <span className="text-[#F472B6] font-extrabold tabular-nums">
                {isLoadingWeekActivity
                  ? <span className="inline-block h-3 w-6 rounded bg-white/15 animate-pulse" aria-hidden="true" />
                  : `${studiedDaysThisWeekCount}/7 ngày`}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {weekDays.map((day) => {
                const isFrozen = !day.isStudied && frozenDateSet.has(day.dateStr);
                const tooltip = day.isStudied
                  ? `${day.label} (${day.dateStr}): ${day.vocabCount} lượt từ vựng · ${day.toeicCount} đề TOEIC`
                  : isFrozen
                  ? `${day.label} (${day.dateStr}): Đã dùng Freeze giữ chuỗi`
                  : `${day.label} (${day.dateStr}): Chưa học`;
                return (
                  <div
                    key={day.dateStr}
                    title={tooltip}
                    className={`p-1.5 rounded-xl flex flex-col items-center justify-between gap-1 transition-all ${
                      isLoadingWeekActivity
                        ? 'bg-white/10 animate-pulse text-transparent'
                        : day.isStudied
                        ? 'bg-gradient-to-b from-[#EC4899] to-[#F43F5E] text-white shadow-xs font-bold'
                        : isFrozen
                        ? 'bg-sky-500/25 border border-sky-300/50 text-sky-100 font-bold'
                        : day.isToday
                        ? 'bg-white/15 border border-[#F472B6] text-pink-200 font-extrabold'
                        : 'bg-white/5 text-white/45 font-medium'
                    }`}
                  >
                    <span className="text-[10px] tracking-wider uppercase">{day.label}</span>
                    <div className="my-0.5 flex items-center justify-center">
                      {isLoadingWeekActivity ? (
                        <span className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : day.isStudied ? (
                        <Flame className="w-3.5 h-3.5 fill-white text-white" />
                      ) : isFrozen ? (
                        <Snowflake className="w-3.5 h-3.5 text-sky-300" />
                      ) : day.isToday ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F472B6]" />
                      ) : (
                        <span className="text-[11px] tabular-nums">{day.dayNum}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Daily Goal Strip */}
      <div>
        {/* Card 2: Mục Tiêu Hôm Nay Section */}
        <div data-dashboard-entrance className="p-5 sm:p-6 rounded-3xl bg-white border border-[#FCE7F3] shadow-[0_6px_20px_rgba(236,72,153,0.06)] space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-gray-900 font-extrabold text-base sm:text-lg">
              <div className="w-9 h-9 rounded-2xl bg-pink-50 flex items-center justify-center text-[#ED4F8E] shrink-0">
                <Target className="w-5 h-5" />
              </div>
              <span>Mục tiêu hôm nay</span>
            </div>
            <button
              onClick={handleOpenGoalModal}
              title="Cài đặt mục tiêu hàng ngày"
              aria-label="Cài đặt mục tiêu hàng ngày"
              className="p-2 rounded-xl text-gray-400 hover:text-[#ED4F8E] hover:bg-[#FFF1F2] transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Ôn tập */}
            <button
              type="button"
              onClick={() => onSelectTopicForFlashcard('all', 'due')}
              className="p-4 rounded-2xl bg-[#FFF5F7] border border-[#FCE7F3] flex flex-col justify-between space-y-2 cursor-pointer hover:border-[#F472B6]/60 transition-all group text-left"
            >
              <div className="flex items-center justify-between text-xs font-bold text-gray-700">
                <span className="inline-flex items-center gap-1.5 group-hover:text-[#ED4F8E] transition-colors">
                  <Clock className="w-4 h-4 text-[#ED4F8E]" />
                  Ôn tập hôm nay
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-pink-400 group-hover:translate-x-0.5 transition-transform" />
              </div>

              <div className="py-1 space-y-1">
                {isLoadingMetrics ? (
                  <div className="h-9 w-28 rounded-lg bg-gray-200 animate-pulse" aria-hidden="true" />
                ) : (
                  <div className="text-3xl font-black text-gray-900 tabular-nums">
                    {unlimitedReview
                      ? `${dashboardMetrics?.uniqueVocabularyStudiedToday || 0}`
                      : `${dashboardMetrics?.uniqueVocabularyStudiedToday || 0}/${dailyReviewLimit}`
                    } <span className="text-xs font-semibold text-gray-500">từ</span>
                  </div>
                )}
                <div className="text-[11px] text-[#ED4F8E] font-semibold">
                  {unlimitedReview ? 'Chế độ ôn không giới hạn' : 'Giới hạn ôn tập/ngày'}
                </div>
              </div>
            </button>

            {/* Từ mới */}
            <div className="p-4 rounded-2xl bg-[#FFF1F2]/60 border border-[#FCE7F3] flex flex-col justify-between space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                <BookOpen className="w-4 h-4 text-[#ED4F8E]" />
                <span>Từ mới hôm nay</span>
              </div>

              <div className="py-1 space-y-2" aria-label="Từ mới hôm nay" aria-busy={isLoadingMetrics}>
                {isLoadingMetrics ? (
                  <div className="h-9 w-28 rounded-lg bg-gray-200 animate-pulse" aria-hidden="true" />
                ) : (
                  <div className="text-3xl font-black text-gray-900 tabular-nums">
                    {newWordsCount}
                    <span className="text-base font-bold text-gray-400">/{dailyGoal}</span>
                  </div>
                )}

                <div className="w-full h-2 bg-[#FCE7F3] rounded-full overflow-hidden">
                  <div
                    data-dashboard-progress
                    style={{ width: isLoadingMetrics ? '100%' : `${newWordsPercent}%` }}
                    className={isLoadingMetrics ? 'h-full bg-gray-200 animate-pulse rounded-full' : 'h-full bg-gradient-to-r from-[#ED4F8E] to-[#F472B6] rounded-full transition-all duration-500'}
                  />
                </div>

                <div className="text-[11px] text-gray-500 font-semibold tabular-nums">
                  {isLoadingMetrics
                    ? <span className="inline-block h-3 w-20 rounded bg-gray-200 animate-pulse" aria-hidden="true" />
                    : `${newWordsPercent}% mục tiêu`}
                </div>
              </div>
            </div>
          </div>

          {/* TOEIC today compact strip */}
          <div className="flex items-center justify-between rounded-2xl border border-sky-100 bg-sky-50/50 px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2 font-bold text-sky-900">
              <ClipboardCheck className="h-4 w-4 text-sky-600" aria-hidden="true" />
              Luyện đề TOEIC hôm nay: <strong className="tabular-nums">{toeicTodayCount} phiên</strong>
            </span>
            {onOpenToeicTests && (
              <button
                type="button"
                onClick={onOpenToeicTests}
                className="font-extrabold text-sky-700 hover:underline cursor-pointer"
              >
                Vào phòng đề →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Detail Views Overlay (If clicked 'Xem chi tiết') */}
      {activeDetailView === 'pending' && (
        <div className="p-4 sm:p-6 rounded-[20px] sm:rounded-[32px] bg-white border border-[#FCE7F3] shadow-2xs space-y-4 sm:space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <button
              onClick={() => { setActiveDetailView(null); setDetailSearchTerm(''); }}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-[#FFF1F2] border border-[#FCE7F3] text-gray-700 hover:text-[#ED4F8E] hover:bg-[#FFE4E6] text-xs font-bold transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Quay lại</span>
            </button>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#E0F2FE] flex items-center justify-center text-[#0284C7] shadow-xs shrink-0">
              <Calendar className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-gray-900">
                Từ chưa đến hạn
              </h2>
              <p className="text-xs text-gray-500 font-medium">
                {pendingItems.length} từ đang chờ ôn tập
              </p>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm từ vựng trong danh sách..."
              value={detailSearchTerm}
              onChange={(e) => setDetailSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#FCE7F3] rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
            />
          </div>

          <div className="bg-white rounded-[20px] sm:rounded-[24px] border border-[#FCE7F3] overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[500px]">
                <thead className="bg-[#FFF5F7] border-b border-[#FCE7F3] text-gray-500 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Từ</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Nghĩa</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">Thời gian tới hạn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FCE7F3]/60">
                  {pendingItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FFF5F7]/50 transition-colors">
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 font-bold text-gray-900">
                        {item.word}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-gray-600 font-medium">
                        {item.meaning}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-right font-medium">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E0F2FE] text-[#0284C7] font-semibold text-[11px]">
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
        <div className="p-4 sm:p-6 rounded-[20px] sm:rounded-[32px] bg-white border border-[#FCE7F3] shadow-2xs space-y-4 sm:space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <button
              onClick={() => { setActiveDetailView(null); setDetailSearchTerm(''); }}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-[#FFF1F2] border border-[#FCE7F3] text-gray-700 hover:text-[#ED4F8E] hover:bg-[#FFE4E6] text-xs font-bold transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Quay lại</span>
            </button>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#D1FAE5] flex items-center justify-center text-[#059669] shadow-xs shrink-0">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-gray-900">
                Từ đã thành thạo
              </h2>
              <p className="text-xs text-gray-500 font-medium">
                {masteredItems.length} từ đã thành thạo
              </p>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm từ vựng..."
              value={detailSearchTerm}
              onChange={(e) => setDetailSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#FCE7F3] rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
            />
          </div>

          <div className="bg-white rounded-[20px] sm:rounded-[24px] border border-[#FCE7F3] overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[650px]">
                <thead className="bg-[#FFF5F7] border-b border-[#FCE7F3] text-gray-500 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Từ</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Nghĩa</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">IPA</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Ngày thành thạo</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FCE7F3]/60">
                  {masteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FFF5F7]/50 transition-colors">
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 font-bold text-gray-900">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handlePlayAudio(item.word)}
                            title="Nghe phát âm"
                            aria-label="Nghe phát âm"
                            className="p-1 rounded-lg text-gray-400 hover:text-[#ED4F8E] hover:bg-[#FFF1F2] transition-colors cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <span>{item.word}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-gray-600 font-medium">
                        {item.meaning}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-gray-400 font-mono text-[11px]">
                        {item.ipa || '-'}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-gray-500 font-medium text-[11px]">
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
                          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-[#FCE7F3] bg-white hover:bg-[#FFF1F2] text-gray-700 hover:text-[#ED4F8E] font-bold text-[11px] transition-all cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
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
        <div className="p-4 sm:p-6 rounded-[20px] sm:rounded-[32px] bg-white border border-[#FCE7F3] shadow-2xs space-y-4 sm:space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <button
              onClick={() => { setActiveDetailView(null); setDetailSearchTerm(''); }}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-[#FFF1F2] border border-[#FCE7F3] text-gray-700 hover:text-[#ED4F8E] hover:bg-[#FFE4E6] text-xs font-bold transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Quay lại</span>
            </button>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#FFE4E6] flex items-center justify-center text-[#E11D48] shadow-xs shrink-0">
              <Brain className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-gray-900">
                Từ vựng khó nhớ
              </h2>
              <p className="text-xs text-gray-500 font-medium">
                {difficultItems.length} từ khó nhớ
              </p>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm từ vựng..."
              value={detailSearchTerm}
              onChange={(e) => setDetailSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#FCE7F3] rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
            />
          </div>

          <div className="bg-white rounded-[20px] sm:rounded-[24px] border border-[#FCE7F3] overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[650px]">
                <thead className="bg-[#FFF5F7] border-b border-[#FCE7F3] text-gray-500 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Từ</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Nghĩa</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">IPA</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5">Số lần quên</th>
                    <th className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FCE7F3]/60">
                  {difficultItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FFF5F7]/50 transition-colors">
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 font-bold text-gray-900">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handlePlayAudio(item.word)}
                            title="Nghe phát âm"
                            aria-label="Nghe phát âm"
                            className="p-1 rounded-lg text-gray-400 hover:text-[#ED4F8E] hover:bg-[#FFF1F2] transition-colors cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <span>{item.word}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-gray-600 font-medium">
                        {item.meaning}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-gray-400 font-mono text-[11px]">
                        {item.ipa || '-'}
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 font-semibold text-[#E11D48]">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48] text-[11px]">
                          {item.fail_count} lần
                        </span>
                      </td>
                      <td className="py-3 px-3 sm:py-3.5 sm:px-5 text-right">
                        <button
                          onClick={() => onSelectTopicForFlashcard('all')}
                          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-gradient-to-r from-[#ED4F8E] to-[#F472B6] text-white font-bold text-[11px] transition-all cursor-pointer shadow-2xs hover:opacity-95"
                        >
                          <Play className="w-3 h-3 fill-white" />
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
          <div className="rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-[0_6px_20px_rgba(236,72,153,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#ED4F8E]">
                  <Layers className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-gray-900">Kho từ vựng của bạn</h2>
                  <p className="text-xs text-gray-500">
                    {isLoadingMetrics
                      ? 'Đang tải thống kê…'
                      : `Tổng ${dashboardMetrics?.totalVocabulary || 0} từ · ${(dashboardMetrics?.masteredVocabulary || 0) + (dashboardMetrics?.learningVocabulary || 0)} từ đã học`}
                  </p>
                </div>
              </div>
              {!isLoadingMetrics && (
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Thành thạo: {dashboardMetrics?.masteredVocabulary || 0}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-pink-700">
                    <span className="h-2.5 w-2.5 rounded-full bg-pink-400" />
                    Đang học: {dashboardMetrics?.learningVocabulary || 0}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
                    Chưa học: {dashboardMetrics?.newVocabulary || 0}
                  </span>
                </div>
              )}
            </div>

            {!isLoadingMetrics && (dashboardMetrics?.totalVocabulary || 0) > 0 && (
              <div className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{
                    width: `${Math.round(((dashboardMetrics?.masteredVocabulary || 0) / (dashboardMetrics?.totalVocabulary || 1)) * 100)}%`,
                  }}
                />
                <div
                  className="h-full bg-pink-400 transition-all"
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
              className="flex flex-col justify-between gap-4 rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-2xs transition-all hover:border-purple-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-gray-500">Cần ôn ngay</p>
                  {isLoadingMetrics ? (
                    <div className="mt-1.5 h-8 w-16 rounded bg-gray-200 animate-pulse" aria-hidden="true" />
                  ) : (
                    <p className="mt-1 text-3xl font-black text-purple-600 tabular-nums">
                      {dashboardMetrics?.dueVocabulary || 0}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] font-medium text-gray-500">Từ đã đến hạn ôn tập</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                  <Clock className="h-5 w-5" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectTopicForFlashcard('all', 'due')}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ED4F8E] to-[#F472B6] px-3 text-xs font-bold text-white shadow-xs transition hover:opacity-95 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-white" />
                Ôn tập ngay
              </button>
            </div>

            {/* Card 2: Chưa đến hạn */}
            <div
              data-dashboard-stat
              className="flex flex-col justify-between gap-4 rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-2xs transition-all hover:border-sky-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-gray-500">Chưa đến hạn</p>
                  <p className="mt-1 text-3xl font-black text-sky-600 tabular-nums">
                    {pendingLearningVocabs.length}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-gray-500">Từ đang trong chu kỳ nhớ</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                  <Calendar className="h-5 w-5" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailView('pending')}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFF9FB] px-3 text-xs font-bold text-gray-700 transition hover:bg-[#FFF1F2] hover:text-[#ED4F8E] cursor-pointer"
              >
                Xem chi tiết
              </button>
            </div>

            {/* Card 3: Đã thành thạo */}
            <div
              data-dashboard-stat
              className="flex flex-col justify-between gap-4 rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-2xs transition-all hover:border-emerald-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-gray-500">Đã thành thạo</p>
                  {isLoadingMetrics ? (
                    <div className="mt-1.5 h-8 w-16 rounded bg-gray-200 animate-pulse" aria-hidden="true" />
                  ) : (
                    <p className="mt-1 text-3xl font-black text-emerald-600 tabular-nums">
                      {dashboardMetrics?.masteredVocabulary || 0}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] font-medium text-gray-500">Từ đã thuộc vững</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailView('mastered')}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFF9FB] px-3 text-xs font-bold text-gray-700 transition hover:bg-[#FFF1F2] hover:text-[#ED4F8E] cursor-pointer"
              >
                Xem chi tiết
              </button>
            </div>

            {/* Card 4: Từ khó nhớ */}
            <div
              data-dashboard-stat
              className="flex flex-col justify-between gap-4 rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-2xs transition-all hover:border-rose-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-gray-500">Từ vựng khó nhớ</p>
                  {isLoadingMetrics ? (
                    <div className="mt-1.5 h-8 w-16 rounded bg-gray-200 animate-pulse" aria-hidden="true" />
                  ) : (
                    <p className="mt-1 text-3xl font-black text-rose-600 tabular-nums">
                      {dashboardMetrics?.difficultVocabulary || 0}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] font-medium text-gray-500">Từ thường hay quên</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                  <Brain className="h-5 w-5" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailView('difficult')}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFF9FB] px-3 text-xs font-bold text-gray-700 transition hover:bg-[#FFF1F2] hover:text-[#ED4F8E] cursor-pointer"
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
            className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-[#FCE7F3] rounded-[20px] sm:rounded-[28px] p-4 sm:p-6 space-y-4 sm:space-y-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="daily-goal-modal-title"
          >

            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 id="daily-goal-modal-title" className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
                  <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-[#ED4F8E] shrink-0" />
                  <span>Cài đặt mục tiêu hàng ngày</span>
                </h3>
                <p className="text-xs text-gray-500">
                  Thiết lập số từ mới và ôn tập mỗi ngày
                </p>
              </div>
              <button
                onClick={() => setIsGoalModalOpen(false)}
                aria-label="Đóng"
                className="p-2 sm:p-2.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Controls */}
            <div className="space-y-4 sm:space-y-5 text-xs">
              {/* Field 1: Số từ mới mỗi ngày */}
              <div className="space-y-2">
                <label htmlFor="daily-goal-input" className="block font-bold text-gray-800">
                  Số từ mới mỗi ngày
                </label>
                <input
                  id="daily-goal-input"
                  type="number"
                  min={1}
                  max={100}
                  value={tempGoal}
                  onChange={(e) => setTempGoal(parseInt(e.target.value, 10) || 0)}
                  className="w-full p-2.5 sm:p-3 bg-[#FFF5F7] border border-[#FCE7F3] rounded-xl font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
                <p className="text-[11px] text-gray-400">Giới hạn 1-100 từ</p>
              </div>

              {/* Field 2: Giới hạn ôn tập */}
              <div className="space-y-2.5 pt-2 border-t border-[#FCE7F3]">
                <div className="flex items-center justify-between">
                  <label htmlFor="unlimited-review-toggle" className="font-bold text-gray-800">
                    Giới hạn ôn tập
                  </label>

                  {/* Toggle switch */}
                  <button
                    id="unlimited-review-toggle"
                    type="button"
                    onClick={() => setTempUnlimited(!tempUnlimited)}
                    aria-label={tempUnlimited ? 'Tắt chế độ không giới hạn' : 'Bật chế độ không giới hạn'}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      tempUnlimited ? 'bg-[#ED4F8E]' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        tempUnlimited ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-gray-600 font-medium text-[11px]">
                  {tempUnlimited && (
                    <span className="text-[#ED4F8E] font-bold">✓</span>
                  )}
                  <span>
                    {tempUnlimited ? 'Không giới hạn số từ ôn tập' : 'Có giới hạn số từ ôn tập'}
                  </span>
                </div>

                {/* Daily Review Limit Input (shown when limited mode is active) */}
                {!tempUnlimited && (
                  <div className="mt-3 space-y-2">
                    <label htmlFor="daily-review-limit-input" className="block text-[11px] font-semibold text-gray-700">
                      Số từ ôn tập tối đa mỗi ngày
                    </label>
                    <input
                      id="daily-review-limit-input"
                      type="number"
                      min={1}
                      max={999}
                      value={tempReviewLimit}
                      onChange={(e) => setTempReviewLimit(parseInt(e.target.value, 10) || 0)}
                      className="w-full p-2.5 sm:p-3 bg-[#FFF5F7] border border-[#FCE7F3] rounded-xl font-bold text-gray-900 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                      placeholder="20"
                    />
                    <p className="text-[10px] text-gray-400">Giới hạn 1-999 từ</p>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#FCE7F3]">
              <button
                onClick={() => setIsGoalModalOpen(false)}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold hover:bg-gray-200 transition-colors cursor-pointer text-xs sm:text-sm"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveGoalSettings}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#ED4F8E] to-[#F472B6] text-white font-bold hover:opacity-95 shadow-2xs transition-all cursor-pointer text-xs sm:text-sm"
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
            className="relative w-full max-w-md bg-white border border-[#FCE7F3] rounded-[20px] sm:rounded-[28px] p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="relearn-modal-title"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 id="relearn-modal-title" className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 text-[#ED4F8E] shrink-0" />
                  <span>Xác nhận học lại</span>
                </h3>
                <p className="text-xs text-gray-500">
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
                className="p-2 sm:p-2.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 rounded-2xl bg-[#FFF5F7] border border-[#FCE7F3] space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-[#ED4F8E] shadow-xs shrink-0">
                  <Volume2 className="w-4 h-4" />
                </div>
                <p className="font-bold text-gray-900 text-sm">
                  {relearnConfirmModal.vocabWord}
                </p>
              </div>
              <div className="text-xs text-gray-600 leading-relaxed pl-10">
                Từ này sẽ được chuyển về danh sách <span className="font-bold text-[#ED4F8E]">&quot;Đang học&quot;</span> với lịch ôn tập mới. Bạn sẽ thấy từ này trong phần <span className="font-bold">&quot;Từ cần ôn ngay&quot;</span> hoặc <span className="font-bold">&quot;Từ chưa đến hạn&quot;</span>.
              </div>
            </div>

            {/* Error Message */}
            {relearnError && (
              <div className="p-3.5 rounded-2xl bg-[#FFE4E6] border border-[#E11D48] text-[#E11D48] text-xs font-bold flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{relearnError}</span>
                </div>
                <button
                  onClick={() => setRelearnError(null)}
                  className="text-[#E11D48] hover:text-[#BE123C] cursor-pointer"
                  aria-label="Đóng thông báo lỗi"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#FCE7F3]">
              <button
                onClick={() => {
                  if (!isRelearnSubmitting) {
                    setRelearnConfirmModal({ isOpen: false, vocabId: '', vocabWord: '' });
                  }
                }}
                disabled={isRelearnSubmitting}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold hover:bg-gray-200 transition-colors cursor-pointer text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Hủy
              </button>
              <button
                onClick={handleRelearnVocab}
                disabled={isRelearnSubmitting}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#ED4F8E] to-[#F472B6] text-white font-bold hover:opacity-95 shadow-2xs transition-all cursor-pointer text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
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
          <div className="p-4 rounded-2xl bg-[#D1FAE5] border border-[#059669] text-[#059669] shadow-2xl flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-[#059669] shrink-0 shadow-xs">
              <Check className="w-4 h-4" />
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-sm font-bold">Thành công!</p>
              <p className="text-xs leading-relaxed">{relearnSuccess}</p>
            </div>
            <button
              onClick={() => setRelearnSuccess(null)}
              className="text-[#059669] hover:text-[#047857] cursor-pointer shrink-0"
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
