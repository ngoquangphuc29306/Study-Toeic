'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Navbar } from '../../components/Navbar';
import { clearNavigationSnapshot, NAVIGATION_DATA_CHANGED, readNavigationSnapshot, runNavigationMutation, saveNavigationSnapshot } from '../../features/gamification/services/navigationSnapshot';
import { useLearningRollout } from '@/features/gamification/components/LearningRollout';
import { Dashboard } from '../../components/Dashboard';
import { ToeicCatalogIntro } from '../../features/toeic-tests/components/ToeicCatalogIntro';
import { useToast } from '../../contexts/ToastContext';
import { updateVocabulary } from '../../services/vocabularyService';
import { useReviewReminder } from '../../features/review-reminder/hooks/useReviewReminder';

// Closed dialogs should not compete with the active page's startup downloads.
const AddVocabModal = dynamic(() => import('../../components/AddVocabModal').then(mod => mod.AddVocabModal));
const CollectionModal = dynamic(() => import('../../components/CollectionModal').then(mod => mod.CollectionModal));
const ExcelImportModal = dynamic(() => import('../../components/ExcelImportModal').then(mod => mod.ExcelImportModal));
const SqlScriptModal = dynamic(() => import('../../components/SqlScriptModal').then(mod => mod.SqlScriptModal));
const ReviewReminderPopup = dynamic(() => import('../../features/review-reminder/components/ReviewReminderPopup').then(mod => mod.ReviewReminderPopup));
import {
  dismissOnboardingChecklist,
  hasPlayedOnboardingGame,
  isOnboardingChecklistDismissed,
  markOnboardingGamePlayed,
  markOnboardingTourCompleted,
  shouldAutoStartOnboardingTour,
} from '../../features/onboarding/storage';
import { OnboardingChecklistCard } from '../../features/onboarding/components/OnboardingChecklistCard';
import { STARTER_COLLECTION_DESCRIPTION, STARTER_COLLECTION_TITLE, STARTER_TOPIC_DESCRIPTION, STARTER_TOPIC_TITLE, STARTER_VOCABULARIES } from '../../features/onboarding/data/starterPack';
import type { GuideModalTab } from '../../features/onboarding/components/OnboardingGuideModal';
const OnboardingGuideModal = dynamic(() => import('../../features/onboarding/components/OnboardingGuideModal').then(mod => mod.OnboardingGuideModal));
const OnboardingSpotlightTour = dynamic(() => import('../../features/onboarding/components/OnboardingSpotlightTour').then(mod => mod.OnboardingSpotlightTour));

// RC15 Code Splitting: Lazy-load tab components that are not rendered by default
// Only Dashboard renders on initial page load; other tabs load on demand
function TabLoadingFallback() {
  return (
    <div
      className="flex min-h-screen items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <span className="text-[#5C635D]">Đang tải nội dung...</span>
    </div>
  );
}

const FlashcardMode = dynamic(
  () => import('../../components/FlashcardMode').then((mod) => mod.FlashcardMode),
  { loading: () => <TabLoadingFallback /> }
);

const SynonymPractice = dynamic(
  () => import('../../features/synonym-practice').then((mod) => mod.SynonymPractice),
  { loading: () => <TabLoadingFallback /> }
);

const ToeicTestCatalog = dynamic(
  () => import('../../features/toeic-tests/components/ToeicTestCatalogPage').then(mod => mod.ToeicTestCatalogPage),
  { loading: () => <TabLoadingFallback /> }
);

const VocabManager = dynamic(
  () => import('../../components/VocabManager').then((mod) => mod.VocabManager),
  { loading: () => <TabLoadingFallback /> }
);

const GameLobby = dynamic(
  () => import('../../features/games/components/GameLobbyPage').then((mod) => mod.GameLobbyPage),
  { loading: () => <TabLoadingFallback /> }
);

import {
  updateUserProgress,
  SrsRating,
  addCollection,
  deleteCollection,
  updateCollection,
  addTopic,
  deleteTopic,
  updateTopic,
  addVocabulary,
  bulkAddVocabularies,
  deleteVocabulary
} from '../../services/vocabService';
import { CollectionHasChildrenError } from '../../services/collectionErrors';
import { TopicHasVocabulariesError } from '../../services/topicErrors';
import type { RatingResult } from '../../services/progressService';
import {
  loadAppCoreData,
  loadAppDerivedData,
  type AppCoreData,
  type AppDerivedData,
} from '../../services/appDataService';
import { createClient } from '@/lib/supabase/client';
import { clearStudySession } from '@/lib/session/storage';
import { buildLoginUrl } from '@/lib/auth/safe-redirect';
import {
  exportVocabulariesAsCSV,
  exportBackupAsJSON
} from '../../services/importExportService';
import type { VocabularyExportScope } from '../../lib/excelUtils';
import { createRequestCoordinator } from '../../lib/data/requestCoordinator';
import { isCurrentRequest } from '../../lib/data/requestGeneration';
import {
  isAuthRetryExhaustedError,
  isAuthSessionExpiredError,
} from '@/lib/supabase/authRetry';
import { applyRatingResult } from '../../lib/srs/applyRatingResult';
import { deriveStudyStats, mergeVocabularyProgressIntoMetrics } from '../../lib/srs/deriveProgress';

import { Collection, FlashcardInitialFilter, Topic, Vocabulary, StudyStats, LearningStatus, VocabularyStudyMode } from '../../lib/types';
import type { DashboardMetrics } from '../../services/dashboardService';

type CreateModalMode = 'collection' | 'section';
type VocabularyUpdate = Partial<
  Pick<
    Vocabulary,
    | 'word'
    | 'phonetic_uk'
    | 'phonetic_us'
    | 'part_of_speech'
    | 'meaning'
    | 'example'
    | 'example_translation'
    | 'synonyms'
    | 'collocations'
    | 'audio_url'
    | 'note'
  >
>;
type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';
type DataStatus = 'idle' | 'loading' | 'success' | 'error';

const DATA_STALE_MS = 5 * 60 * 1000;
const RESUME_DEBOUNCE_MS = 750;

export default function AppPage({ localProgressUserId: previewOwner }: { localProgressUserId?: string } = {}) {
  const [coreDataCoordinator] = useState(() => createRequestCoordinator<AppCoreData>());
  const [derivedDataCoordinator] = useState(() => createRequestCoordinator<AppDerivedData>());
  const mountedRef = useRef(false);
  const derivedGenerationRef = useRef(0);
  const router = useRouter();
  const { showToast } = useToast();

  // Auth state
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const rollout = useLearningRollout();
  const localProgressUserId = previewOwner ?? (rollout.enabled ? rollout.ownerId ?? undefined : undefined);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'flashcard' | 'synonyms' | 'vocab-manager' | 'toeic-tests' | 'games'>('dashboard');
  const [vocabFocusTarget, setVocabFocusTarget] = useState<{ collectionTitle?: string; topicTitle: string } | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    // Fetch the requested tab's code alongside auth/data, not after core finishes.
    if (tab === 'toeic-tests') void import('../../features/toeic-tests/components/ToeicTestCatalogPage').catch(() => undefined);
    if (tab === 'vocab-manager') void import('../../components/VocabManager').catch(() => undefined);
    if (tab === 'dashboard' || tab === 'flashcard' || tab === 'synonyms' || tab === 'toeic-tests' || tab === 'games') {
      // Restore the tab requested by a return URL (e.g. from /app/account or study workspace).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveTab(tab);
      router.replace('/app', { scroll: false });
    } else if (tab === 'vocab-manager') {
      const focusTopic = params.get('focusTopic');
      const focusCollection = params.get('focusCollection') ?? undefined;
      if (focusTopic) {
        setVocabFocusTarget({ collectionTitle: focusCollection, topicTitle: focusTopic });
      }
      setActiveTab('vocab-manager');
      router.replace('/app', { scroll: false });
    }
  }, [router]);

  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [initialFlashcardStatus, setInitialFlashcardStatus] = useState<FlashcardInitialFilter | undefined>(undefined);
  const [defaultModalTopicId, setDefaultModalTopicId] = useState<string | undefined>(undefined);

  const [collections, setCollections] = useState<Collection[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [vocabularies, setVocabularies] = useState<Vocabulary[]>([]);
  const [stats, setStats] = useState<StudyStats>({
    totalWords: 0,
    masteredCount: 0,
    learningCount: 0,
    newCount: 0,
    dailyStreak: 0,
    todayStudiedCount: 0,
  });

  // Phase 9.8: Dashboard metrics ownership (single source of truth for streak)
  const [dashboardMetrics, setDashboardMetrics] = useState<DashboardMetrics | null>(null);
  const [weekActivity, setWeekActivity] = useState<Array<{ date: string; count: number }>>([]);
  const [isLoadingDashboardMetrics, setIsLoadingDashboardMetrics] = useState(true);

  const [isLoadingWeekActivity, setIsLoadingWeekActivity] = useState(true);

  // Unknown until the first successful aggregate, including after a failed load.
  const currentStreak = dashboardMetrics?.studyStreak ?? null;

  // Onboarding state (declared before review-reminder block check)
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [guideModalTab, setGuideModalTab] = useState<GuideModalTab>('roadmap');
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [isSeedingStarterPack, setIsSeedingStarterPack] = useState(false);
  const [onboardingStorageTick, setOnboardingStorageTick] = useState(0);
  const autoTourCheckedUserRef = useRef<string | null>(null);
  const starterLockRef = useRef(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isCollectionModalOpen, setIsCollectionModalOpen] = useState<boolean>(false);
  const [collectionModalMode, setCollectionModalMode] = useState<CreateModalMode>('collection');
  const [collectionModalDefaultId, setCollectionModalDefaultId] = useState<string | undefined>(undefined);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState<boolean>(false);
  const [isSqlModalOpen, setIsSqlModalOpen] = useState<boolean>(false);
  const [editingVocabulary, setEditingVocabulary] = useState<Vocabulary | null>(null);
  const [dataStatus, setDataStatus] = useState<DataStatus>('idle');
  const [dataError, setDataError] = useState<string | null>(null);
  const [lastDataLoadedAt, setLastDataLoadedAt] = useState<number | null>(null);
  const [lastStudySessionCompletedAt, setLastStudySessionCompletedAt] = useState<number | null>(null);
  useEffect(() => {
    if (authUserId === localProgressUserId && authUserId
      && authStatus === 'authenticated' && dataStatus === 'success' && lastDataLoadedAt !== null)
      saveNavigationSnapshot(authUserId, { collections, topics, vocabularies, stats }, lastDataLoadedAt);
  }, [authUserId, authStatus, localProgressUserId, dataStatus, lastDataLoadedAt, collections, topics, vocabularies, stats]);

  const previousUserIdRef = useRef<string | null>(null);
  const authStatusRef = useRef<AuthStatus>('loading');
  const authUserIdRef = useRef<string | null>(null);
  const ratingIdentityGenerationRef = useRef(0);
  const dataStatusRef = useRef<DataStatus>('idle');
  const lastDataLoadedAtRef = useRef<number | null>(null);
  const hasSuccessfulDataRef = useRef(false);
  const loadGenerationRef = useRef(0);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ratingDerivedRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ratingDerivedRetryAttemptRef = useRef(0);
  const ratingDerivedNeedsRetryRef = useRef(false);
  const ratingDerivedWarningShownRef = useRef(false);
  const ratingDerivedRefreshRef = useRef<() => void>(() => undefined);
  const mutate = useCallback(<T,>(action: () => Promise<T>): Promise<T> => {
    const owner = authUserIdRef.current;
    return owner && owner === localProgressUserId
      ? runNavigationMutation(owner, action, () => !mountedRef.current || dataStatusRef.current === 'loading') : action();
  }, [localProgressUserId]);
  const authFailureHandlerRef = useRef<(userId: string) => void>(() => undefined);
  const authRetryBlockedRef = useRef(false);
  const sessionCheckResolvedRef = useRef(false);
  const initialSessionUserIdRef = useRef<string | null>(null);
  const authDataLoadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vocabulariesRef = useRef<Vocabulary[]>([]);
  const localDataRevisionRef = useRef(0);
  const ratingDerivedDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleDerivedRetry = useCallback(() => {
    if (ratingDerivedRetryTimerRef.current || !ratingDerivedNeedsRetryRef.current ||
      ratingDerivedRetryAttemptRef.current >= 1 || !mountedRef.current) return;

    ratingDerivedRetryAttemptRef.current = 1;
    ratingDerivedRetryTimerRef.current = setTimeout(() => {
      ratingDerivedRetryTimerRef.current = null;
      void ratingDerivedRefreshRef.current();
    }, 3000);
  }, []);

  // Core and aggregates start together and commit independently.
  const refreshAppData = useCallback(async (allowNavigationSnapshot = false) => {
    const currentUserId = authUserIdRef.current;
    if (!mountedRef.current || authStatusRef.current !== 'authenticated' || !currentUserId) return;

    const generation = ++loadGenerationRef.current;
    const identityGeneration = ratingIdentityGenerationRef.current;
    const localRevisionAtRequest = localDataRevisionRef.current;
    const isCurrent = () => mountedRef.current &&
      identityGeneration === ratingIdentityGenerationRef.current &&
      isCurrentRequest(
        { userId: currentUserId, generation },
        { userId: authUserIdRef.current || '', generation: loadGenerationRef.current }
      ) && authStatusRef.current === 'authenticated';

    dataStatusRef.current = 'loading';
    setDataStatus('loading');
    setDataError(null);
    ratingDerivedRetryAttemptRef.current = 0;
    if (ratingDerivedRetryTimerRef.current) {
      clearTimeout(ratingDerivedRetryTimerRef.current);
      ratingDerivedRetryTimerRef.current = null;
    }
    // A new refresh must not relabel an older in-flight response as fresh.
    const navigation = allowNavigationSnapshot && localProgressUserId === currentUserId
      ? readNavigationSnapshot(currentUserId) : null;
    if (!navigation) clearNavigationSnapshot(currentUserId);
    coreDataCoordinator.clear(currentUserId);
    const request = navigation ? Promise.resolve(navigation.core)
      : coreDataCoordinator.getOrCreate(currentUserId, () => loadAppCoreData(currentUserId));
    ratingDerivedRefreshRef.current();

    try {
      const snapshot = await request;
      if (!isCurrent()) return;

      const hasLocalChanges = localDataRevisionRef.current !== localRevisionAtRequest;
      const effectiveVocabularies = hasLocalChanges ? vocabulariesRef.current : snapshot.vocabularies;
      setCollections(snapshot.collections);
      setTopics(snapshot.topics);
      vocabulariesRef.current = effectiveVocabularies;
      setVocabularies(effectiveVocabularies);
      setStats(hasLocalChanges ? deriveStudyStats(effectiveVocabularies) : snapshot.stats);
      setDashboardMetrics((previous) => previous
        ? mergeVocabularyProgressIntoMetrics(previous, effectiveVocabularies)
        : previous);
      hasSuccessfulDataRef.current = true;
      dataStatusRef.current = 'success';
      setDataStatus('success');
      setDataError(null);
      const loadedAt = navigation?.savedAt ?? Date.now();
      lastDataLoadedAtRef.current = loadedAt;
      setLastDataLoadedAt(loadedAt);
    } catch (err) {
      if (!isCurrent()) return;
      console.error('Error loading EasyTOEIC data:', err);
      if (isAuthSessionExpiredError(err)) {
        authFailureHandlerRef.current(currentUserId);
        return;
      }
      if (isAuthRetryExhaustedError(err)) authRetryBlockedRef.current = true;
      dataStatusRef.current = 'error';
      setDataStatus('error');
      setDataError(err instanceof Error ? err.message : 'Unable to load data. Please try again.');
    }
  }, [coreDataCoordinator, localProgressUserId]);
  useEffect(() => {
    if (!localProgressUserId) return;
    const changed = (event: Event) => {
      if ((event as CustomEvent<{ ownerId: string }>).detail?.ownerId === authUserIdRef.current) void refreshAppData();
    };
    window.addEventListener(NAVIGATION_DATA_CHANGED, changed);
    return () => window.removeEventListener(NAVIGATION_DATA_CHANGED, changed);
  }, [localProgressUserId, refreshAppData]);

  // Phase 2C Fix: Auth state change listener
  // Phase 6 Fix: Track user identity to detect actual user switches
  // Phase 9.5: Application-level auth listener (scoped to /app route)
  //
  // Mount Scope: /app route only
  // - Does NOT run when recovery links open /reset-password directly
  // - PASSWORD_RECOVERY handling moved to root-level AuthEventBridge
  // - This listener manages application state for signed-in users
  /* Legacy auth/data effects replaced by the session-aware loader below.

  useEffect(() => {
    const supabase = createClient();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      const currentUserId = session?.user?.id || null;
      const previousUserId = previousUserIdRef.current;

      // Defensive: Only handle events when actually on /app route
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/app')) {
        return;
      }

      if (event === 'PASSWORD_RECOVERY') {
        // PASSWORD_RECOVERY is handled by root-level AuthEventBridge
        // This is a fallback if user reaches /app during recovery flow
        return; // Don't reload app data during recovery flow
      }

      if (event === 'SIGNED_OUT') {
        // Clear the outgoing user's session
        if (previousUserId) {
          clearStudySession(previousUserId);
        }

        // Clear all state immediately
        setCollections([]);
        setTopics([]);
        setVocabularies([]);
        setStats({
          totalWords: 0,
          masteredCount: 0,
          learningCount: 0,
          newCount: 0,
          dailyStreak: 0,
          todayStudiedCount: 0,
        });
        setDashboardMetrics(null);
        setWeekActivity([]);
        setIsLoadingDashboardMetrics(true);
        setSelectedTopicId('all');

        previousUserIdRef.current = null;

        // Navbar will clear its profile state on next render
        // No need to call getCurrentProfile() after sign out
      } else if (event === 'SIGNED_IN') {
        // SIGNED_IN: New authentication session established
        // This is a real login, not just a user metadata update

        // Validate session exists
        if (!session?.user) {
          return;
        }

        // Detect actual user identity change (Alice → Bob)
        const userChanged = previousUserId !== null && previousUserId !== currentUserId;

        if (userChanged && previousUserId) {
          // Clear the previous user's session
          clearStudySession(previousUserId);
        }

        // Clear all state on user change or initial sign-in
        if (userChanged || previousUserId === null) {
          setCollections([]);
          setTopics([]);
          setVocabularies([]);
          setStats({
            totalWords: 0,
            masteredCount: 0,
            learningCount: 0,
            newCount: 0,
            dailyStreak: 0,
            todayStudiedCount: 0,
          });
          setDashboardMetrics(null);
          setWeekActivity([]);
          setIsLoadingDashboardMetrics(true);
          setSelectedTopicId('all');
        }

        // Update tracked user ID
        previousUserIdRef.current = currentUserId;

        // RC2 Fix: Do NOT reload data here
        // Auth initialization flow (useEffect[authStatus]) is the single source
        // of initial data load after SIGNED_IN completes.
        // This prevents duplicate 12-query load on fresh login.
      } else if (event === 'USER_UPDATED') {
        // USER_UPDATED: User metadata changed (name, avatar, password, etc.)
        // This is NOT a new login - do not treat it as SIGNED_IN

        // Defensive: Ignore USER_UPDATED during password recovery flow
        if (typeof window !== 'undefined') {
          const recoveryMarker = sessionStorage.getItem('password_recovery_flow');
          if (recoveryMarker) {
            // Password recovery in progress - ignore this event
            return;
          }
        }

        // For USER_UPDATED on /app:
        // - Do NOT clear all app state
        // - Do NOT reload collections/topics/vocabulary/dashboard
        // - Profile will be refreshed by Navbar's own effect when needed
        // - No action required here

        // Update tracked user ID if it changed (edge case: user ID shouldn't change on update)
        if (currentUserId && currentUserId !== previousUserId) {
          previousUserIdRef.current = currentUserId;
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Auth Initialization Guard
  // Check authentication BEFORE loading any data
  // Flow: checking → verify user → authenticated OR redirect to login
  useEffect(() => {
    let isMounted = true;

    const checkAuth = async () => {
      try {
        const supabase = createClient();
        const { data: { user }, error } = await supabase.auth.getUser();

        if (!isMounted) return;

        if (error || !user) {
          // Not authenticated - redirect to login with return path
          const loginUrl = buildLoginUrl('/app');
          router.replace(loginUrl);
          setAuthStatus('unauthenticated');
          return;
        }

        // Authenticated - mark as ready
        setAuthStatus('authenticated');
      } catch (err) {
        console.error('Auth check error:', err);
        if (isMounted) {
          // On error, redirect to login
          const loginUrl = buildLoginUrl('/app');
          router.replace(loginUrl);
          setAuthStatus('unauthenticated');
        }
      }
    };

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, [router]);

  // Initial Data Load
  // Only runs AFTER authentication is confirmed
  // RC2 Fix: This is the SINGLE source of initial data load
  // Runs after fresh login, page refresh, and user switching
  useEffect(() => {
    // Wait for auth confirmation
    if (authStatus !== 'authenticated') {
      return;
    }

    let isMounted = true;
    const initData = async () => {
      try {
        const [fetchedCols, fetchedTopics, fetchedVocab, fetchedStats, fetchedMetrics, fetchedWeek] = await Promise.all([
          getCollections(),
          getTopics(),
          getVocabByTopic('all'),
          getStudyStats(),
          getDashboardMetrics(),
          getWeekActivity(),
        ]);
        if (isMounted) {
          setCollections(fetchedCols);
          setTopics(fetchedTopics);
          setVocabularies(fetchedVocab);
          setStats(fetchedStats);
          setDashboardMetrics(fetchedMetrics);
          setWeekActivity(fetchedWeek);
          setIsLoadingDashboardMetrics(false);
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Error loading EasyTOEIC data:', err);
        if (isMounted) {
          setIsLoadingDashboardMetrics(false);
          setIsLoading(false);
        }
      }
    };

    initData();
    return () => {
      isMounted = false;
    };
  }, [authStatus]); // Dependency on authStatus to run after auth confirmed */

  const commitVocabularies = useCallback((
    nextOrUpdater: Vocabulary[] | ((current: Vocabulary[]) => Vocabulary[])
  ) => {
    const next = typeof nextOrUpdater === 'function'
      ? nextOrUpdater(vocabulariesRef.current)
      : nextOrUpdater;

    localDataRevisionRef.current += 1;
    derivedGenerationRef.current += 1;
    if (authUserIdRef.current) derivedDataCoordinator.clear(authUserIdRef.current);
    // A local mutation invalidates every pre-mutation aggregate and retry.
    if (ratingDerivedRetryTimerRef.current) {
      clearTimeout(ratingDerivedRetryTimerRef.current);
      ratingDerivedRetryTimerRef.current = null;
    }
    ratingDerivedRetryAttemptRef.current = 0;
    vocabulariesRef.current = next;
    setVocabularies(next);
    setStats(deriveStudyStats(next));
    setDashboardMetrics((previous) => previous
      ? mergeVocabularyProgressIntoMetrics(previous, next)
      : previous);
  }, [derivedDataCoordinator]);

  const clearAppData = useCallback((outgoingUserId: string | null) => {
    clearNavigationSnapshot(outgoingUserId ?? undefined);
    ratingIdentityGenerationRef.current += 1;
    initialSessionUserIdRef.current = null;
    if (authDataLoadTimerRef.current) clearTimeout(authDataLoadTimerRef.current);
    authDataLoadTimerRef.current = null;
    if (outgoingUserId) clearStudySession(outgoingUserId);

    loadGenerationRef.current += 1;
    derivedGenerationRef.current += 1;
    localDataRevisionRef.current += 1;
    if (outgoingUserId) {
      coreDataCoordinator.clear(outgoingUserId);
      derivedDataCoordinator.clear(outgoingUserId);
    }
    hasSuccessfulDataRef.current = false;
    lastDataLoadedAtRef.current = null;
    vocabulariesRef.current = [];
    setCollections([]);
    setTopics([]);
    setVocabularies([]);
    setStats({
      totalWords: 0,
      masteredCount: 0,
      learningCount: 0,
      newCount: 0,
      dailyStreak: 0,
      todayStudiedCount: 0,
    });
    setDashboardMetrics(null);
    setWeekActivity([]);
    setIsLoadingDashboardMetrics(true);
    setIsLoadingWeekActivity(true);
    if (ratingDerivedRetryTimerRef.current) clearTimeout(ratingDerivedRetryTimerRef.current);
    if (ratingDerivedDebounceTimerRef.current) clearTimeout(ratingDerivedDebounceTimerRef.current);
    ratingDerivedRetryTimerRef.current = null;
    ratingDerivedDebounceTimerRef.current = null;
    dataStatusRef.current = 'idle';
    setDataStatus('idle');
    setDataError(null);
    setLastDataLoadedAt(null);
    setLastStudySessionCompletedAt(null);
    setSelectedTopicId('all');
    setEditingVocabulary(null);
    setIsAddModalOpen(false);
    setIsCollectionModalOpen(false);
    setIsExcelModalOpen(false);
    setIsSqlModalOpen(false);
    setDefaultModalTopicId(undefined);
    setCollectionModalDefaultId(undefined);
    setVocabFocusTarget(null);
    setIsGuideModalOpen(false);
    setIsTourOpen(false);
    setIsSeedingStarterPack(false);
    starterLockRef.current = false;
    autoTourCheckedUserRef.current = null;
    ratingDerivedNeedsRetryRef.current = false;
    ratingDerivedRetryAttemptRef.current = 0;
    ratingDerivedWarningShownRef.current = false;
    authRetryBlockedRef.current = false;
  }, [coreDataCoordinator, derivedDataCoordinator]);

  const handleSessionExpired = useCallback((outgoingUserId: string) => {
    clearAppData(outgoingUserId);
    authStatusRef.current = 'unauthenticated';
    authUserIdRef.current = null;
    setAuthUserId(null);
    setAuthStatus('unauthenticated');
    router.replace(buildLoginUrl('/app'));
  }, [clearAppData, router]);

  useEffect(() => {
    authFailureHandlerRef.current = handleSessionExpired;
  }, [handleSessionExpired]);

  const scheduleResumeRefresh = useCallback(() => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);

    resumeTimerRef.current = setTimeout(() => {
      resumeTimerRef.current = null;
      if (
        typeof document === 'undefined' ||
        document.visibilityState !== 'visible' ||
        authStatusRef.current !== 'authenticated' ||
        !authUserIdRef.current ||
        (typeof navigator !== 'undefined' && navigator.onLine === false)
      ) return;

      const isStale = !lastDataLoadedAtRef.current || Date.now() - lastDataLoadedAtRef.current > DATA_STALE_MS;
      const shouldRefreshApp = !authRetryBlockedRef.current && (
        dataStatusRef.current === 'error' || dataStatusRef.current === 'idle' || isStale
      );
      if (shouldRefreshApp) {
        void refreshAppData();
      } else if (ratingDerivedNeedsRetryRef.current) {
        ratingDerivedRefreshRef.current();
      }
    }, RESUME_DEBOUNCE_MS);
  }, [refreshAppData]);

  const handleManualDataRetry = useCallback(() => {
    authRetryBlockedRef.current = false;
    void refreshAppData();
  }, [refreshAppData]);

  const handleAuthSession = useCallback((event: AuthChangeEvent, session: { user?: { id: string } } | null) => {
    if (!mountedRef.current) return;
    const currentUserId = session?.user?.id || null;
    const previousUserId = previousUserIdRef.current;

    if (event === 'PASSWORD_RECOVERY') return;

    // A delayed INITIAL_SESSION(null) must not erase a session that has
    // already been restored by getSession(). Only SIGNED_OUT is authoritative
    // for clearing an already authenticated user.
    if (event !== 'SIGNED_OUT' && !currentUserId && authUserIdRef.current) return;
    // Subscription and getSession restore the same logical initial load.
    // Genuine refreshes still start fresh requests with their own generations.
    if (event === 'INITIAL_SESSION' && currentUserId &&
      initialSessionUserIdRef.current === currentUserId) return;

    if (event === 'SIGNED_OUT' || !currentUserId) {
      if (event === 'SIGNED_OUT' || sessionCheckResolvedRef.current) {
        clearAppData(previousUserId);
        previousUserIdRef.current = null;
        authUserIdRef.current = null;
        authStatusRef.current = 'unauthenticated';
        setAuthUserId(null);
        setAuthStatus('unauthenticated');
        if (event === 'SIGNED_OUT') router.replace(buildLoginUrl('/app'));
      }
      return;
    }

    const userChanged = previousUserId !== null && previousUserId !== currentUserId;
    if (userChanged) clearAppData(previousUserId);

    previousUserIdRef.current = currentUserId;
    authUserIdRef.current = currentUserId;
    authStatusRef.current = 'authenticated';
    authRetryBlockedRef.current = false;
    setAuthUserId(currentUserId);
    setAuthStatus('authenticated');

    // Keep the auth callback lightweight; wait until session storage settles.
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
      initialSessionUserIdRef.current = currentUserId;
      if (authDataLoadTimerRef.current) clearTimeout(authDataLoadTimerRef.current);
      authDataLoadTimerRef.current = setTimeout(() => {
        authDataLoadTimerRef.current = null;
        void refreshAppData(true);
      }, 0);
    } else if (event === 'TOKEN_REFRESHED') {
      scheduleResumeRefresh();
    }
  }, [clearAppData, refreshAppData, router, scheduleResumeRefresh]);

  useEffect(() => {
    let isMounted = true;
    mountedRef.current = true;
    let authRetryTimer: ReturnType<typeof setTimeout> | null = null;
    const supabase = createClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      if (isMounted) handleAuthSession(event, session);
    });

    const resolveInitialSession = async (retry = false) => {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (!isMounted) return;

      if (error) {
        console.error('Auth session restore error:', error);
        if (!retry) authRetryTimer = setTimeout(() => void resolveInitialSession(true), 1000);
        return;
      }

      sessionCheckResolvedRef.current = true;
      handleAuthSession('INITIAL_SESSION', session);
      if (!session) router.replace(buildLoginUrl('/app'));
    };

    void resolveInitialSession();
    return () => {
      isMounted = false;
      mountedRef.current = false;
      initialSessionUserIdRef.current = null;
      if (authDataLoadTimerRef.current) clearTimeout(authDataLoadTimerRef.current);
      authDataLoadTimerRef.current = null;
      loadGenerationRef.current += 1;
      derivedGenerationRef.current += 1;
      coreDataCoordinator.clearAll();
      derivedDataCoordinator.clearAll();
      if (authRetryTimer) clearTimeout(authRetryTimer);
      subscription.unsubscribe();
    };
  }, [coreDataCoordinator, derivedDataCoordinator, handleAuthSession, router]);

  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        scheduleResumeRefresh();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleVisibilityOrFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleVisibilityOrFocus);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, [scheduleResumeRefresh]);

  // Rating has two independent phases: the RPC mutation is critical for the
  // study session; aggregates are eventually consistent and must never reject it.
  const refreshRatingDerivedData = useCallback(async (): Promise<void> => {
    const currentUserId = authUserIdRef.current;
    if (!mountedRef.current || authStatusRef.current !== 'authenticated' || !currentUserId) return;

    const generation = ++derivedGenerationRef.current;
    const identityGeneration = ratingIdentityGenerationRef.current;
    const localRevisionAtRequest = localDataRevisionRef.current;
    const isCurrent = () => mountedRef.current &&
      identityGeneration === ratingIdentityGenerationRef.current &&
      localRevisionAtRequest === localDataRevisionRef.current &&
      isCurrentRequest(
        { userId: currentUserId, generation },
        { userId: authUserIdRef.current || '', generation: derivedGenerationRef.current }
      ) && authStatusRef.current === 'authenticated';
    derivedDataCoordinator.clear(currentUserId);
    const request = derivedDataCoordinator.getOrCreate(
      currentUserId,
      () => loadAppDerivedData(currentUserId)
    );

    try {
      const snapshot = await request;
      if (!isCurrent()) return;
      const aggregateAuthError = Object.values(snapshot.aggregateErrors)
        .find((error) => isAuthSessionExpiredError(error) || isAuthRetryExhaustedError(error));
      if (aggregateAuthError) throw aggregateAuthError;

      if (snapshot.dashboardMetrics) {
        setDashboardMetrics(hasSuccessfulDataRef.current
          ? mergeVocabularyProgressIntoMetrics(snapshot.dashboardMetrics, vocabulariesRef.current)
          : snapshot.dashboardMetrics);
        setIsLoadingDashboardMetrics(false);
      }
      if (snapshot.weekActivity) {
        setWeekActivity(snapshot.weekActivity);
        setIsLoadingWeekActivity(false);
      }

      const hasAggregateErrors = Object.keys(snapshot.aggregateErrors).length > 0;
      ratingDerivedNeedsRetryRef.current = hasAggregateErrors;
      if (hasAggregateErrors) {
        if (!ratingDerivedWarningShownRef.current) {
          ratingDerivedWarningShownRef.current = true;
          showToast('Một số thống kê chưa cập nhật được. Ứng dụng sẽ tự thử lại.', 'info');
        }
        scheduleDerivedRetry();
      } else {
        ratingDerivedRetryAttemptRef.current = 0;
        ratingDerivedWarningShownRef.current = false;
        if (ratingDerivedRetryTimerRef.current) {
          clearTimeout(ratingDerivedRetryTimerRef.current);
          ratingDerivedRetryTimerRef.current = null;
        }
      }
    } catch (error) {
      if (!isCurrent()) return;

      if (isAuthSessionExpiredError(error)) {
        authFailureHandlerRef.current(currentUserId);
        return;
      }

      if (isAuthRetryExhaustedError(error)) {
        ratingDerivedNeedsRetryRef.current = false;
        console.warn('Derived data refresh stopped after a second 401.');
        if (!ratingDerivedWarningShownRef.current) {
          ratingDerivedWarningShownRef.current = true;
          showToast('Không thể xác thực lại thống kê. Vui lòng thử lại sau.', 'info');
        }
        return;
      }

      ratingDerivedNeedsRetryRef.current = true;
      console.warn('Some derived rating data could not be refreshed. Keeping the last successful snapshot.', error);

      if (!ratingDerivedWarningShownRef.current) {
        ratingDerivedWarningShownRef.current = true;
        showToast('Đã lưu đánh giá. Một số thống kê sẽ được cập nhật lại sau.', 'info');
      }

      // Retry once in the background. Further retries happen on focus/resume.
      scheduleDerivedRetry();
    }
  }, [derivedDataCoordinator, scheduleDerivedRetry, showToast]);

  useEffect(() => {
    ratingDerivedRefreshRef.current = () => {
      void refreshRatingDerivedData();
    };
  }, [refreshRatingDerivedData]);

  useEffect(() => {
    return () => {
      ratingIdentityGenerationRef.current += 1;
      if (ratingDerivedRetryTimerRef.current) clearTimeout(ratingDerivedRetryTimerRef.current);
      if (ratingDerivedDebounceTimerRef.current) clearTimeout(ratingDerivedDebounceTimerRef.current);
    };
  }, []);

  // Performance: Debounce derived-data refresh after each rating to avoid
  // flooding Supabase Free plan when user rates words quickly (3-5s/word).
  // Reduces requests from ~20/session to ~3-4/session.
  const RATING_DERIVED_DEBOUNCE_MS = 5000;

  const debouncedRefreshRatingDerivedData = useCallback(() => {
    if (ratingDerivedDebounceTimerRef.current) {
      clearTimeout(ratingDerivedDebounceTimerRef.current);
    }
    ratingDerivedDebounceTimerRef.current = setTimeout(() => {
      ratingDerivedDebounceTimerRef.current = null;
      void refreshRatingDerivedData();
    }, RATING_DERIVED_DEBOUNCE_MS);
  }, [refreshRatingDerivedData]);

  // Flush any pending debounced refresh immediately (e.g. on session completion)
  const flushDebouncedRefresh = useCallback(() => {
    if (ratingDerivedDebounceTimerRef.current) {
      clearTimeout(ratingDerivedDebounceTimerRef.current);
      ratingDerivedDebounceTimerRef.current = null;
    }
    void refreshRatingDerivedData();
  }, [refreshRatingDerivedData]);

  // The RPC result is the immediate progress source of truth. Derived refresh
  // runs separately and intentionally cannot reject this mutation promise.
  const handleUpdateProgress = useCallback(async (
    vocabId: string,
    status: LearningStatus,
    rating?: SrsRating,
    idempotencyKey?: string,
    mode?: VocabularyStudyMode
  ): Promise<RatingResult> => {
    const actionUserId = authUserIdRef.current;
    const identityGeneration = ratingIdentityGenerationRef.current;
    if (!actionUserId || authStatusRef.current !== 'authenticated') {
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }

    // Callers that own a retry lifecycle provide the original key. Legacy or
    // non-retrying callers still get one key per logical mutation invocation.
    const mutationIdempotencyKey = idempotencyKey || crypto.randomUUID();
    const ratingResult = await mutate(() => mode
      ? updateUserProgress(vocabId, status, rating, mutationIdempotencyKey, mode)
      : updateUserProgress(vocabId, status, rating, mutationIdempotencyKey));

    // A completed RPC stays successful, but cannot patch another auth session,
    // including a sign-out followed by signing back into the same account.
    if (
      actionUserId !== authUserIdRef.current ||
      identityGeneration !== ratingIdentityGenerationRef.current ||
      authStatusRef.current !== 'authenticated'
    ) return ratingResult;

    const patchedVocabularies = vocabulariesRef.current.map((vocabulary) => (
      vocabulary.id === vocabId ? applyRatingResult(vocabulary, ratingResult) : vocabulary
    ));
    commitVocabularies(patchedVocabularies);

    debouncedRefreshRatingDerivedData();
    return ratingResult;
  }, [commitVocabularies, debouncedRefreshRatingDerivedData, mutate]);

  const handleAddCollection = async (newCol: Omit<Collection, 'id'>) => {
    try {
      const col = await mutate(() => addCollection(newCol));

      // Batch Fix Phase 2: Only update collections state, do NOT refetch all app data
      // Add operation only changes collections table (1 row added)
      // Topics, vocabularies, stats, metrics, week activity are unchanged
      setCollections((prevCollections) => [...prevCollections, col]);

      showToast('Tạo bộ sưu tập thành công! ✨', 'success');
      return col;
    } catch (err) {
      console.error('Add collection error:', err);
      showToast('Không thể tạo bộ sưu tập. Vui lòng thử lại.', 'error');
      throw err;
    }
  };

  const handleUpdateCollection = async (colId: string, updates: Partial<Collection>) => {
    try {
      // Batch Fix Phase 3: Update local state immediately, then save to server
      // No refetch needed - only 1 collection modified, no dependencies changed
      await mutate(() => updateCollection(colId, updates));

      setCollections((prev) => prev.map((c) => (c.id === colId ? { ...c, ...updates } : c)));
      showToast('Cập nhật bộ sưu tập thành công! ✨', 'success');
    } catch (err) {
      console.error('Update collection error:', err);
      showToast('Không thể cập nhật bộ sưu tập. Vui lòng thử lại.', 'error');
      throw err;
    }
  };

  const handleUpdateTopic = async (topicId: string, updates: Partial<Topic>) => {
    try {
      // Batch Fix Phase 5: Update local state immediately, then save to server
      // No refetch needed - only 1 topic modified, no dependencies changed
      await mutate(() => updateTopic(topicId, updates));

      setTopics((prev) => prev.map((t) => (t.id === topicId ? { ...t, ...updates } : t)));
      showToast('Cập nhật học phần thành công! ✨', 'success');
    } catch (err) {
      console.error('Update topic error:', err);
      showToast('Không thể cập nhật học phần. Vui lòng thử lại.', 'error');
      throw err;
    }
  };

  const handleDeleteCollection = async (colId: string) => {
    try {
      await mutate(() => deleteCollection(colId));

      setCollections((currentCollections) => currentCollections.filter((collection) => collection.id !== colId));
      showToast('Xóa bộ sưu tập thành công! ✨', 'success');
    } catch (err) {
      if (err instanceof CollectionHasChildrenError) {
        showToast('Không thể xóa bộ sưu tập này vì vẫn còn chủ đề hoặc từ vựng. Hãy xóa dữ liệu bên trong trước.', 'error');
      } else if (err instanceof Error) {
        showToast(err.message, 'error');
      } else {
        showToast('Không thể xóa bộ sưu tập. Vui lòng thử lại.', 'error');
      }
      throw err;
    }
  };

  const handleAddTopic = async (newTopic: Omit<Topic, 'id'>) => {
    try {
      const topic = await mutate(() => addTopic(newTopic));

      // Batch Fix Phase 4: Only update topics state, do NOT refetch all app data
      // Add operation only changes topics table (1 row added)
      // Collections, vocabularies, stats, metrics, week activity are unchanged
      setTopics((prevTopics) => [...prevTopics, topic]);

      showToast('Tạo học phần thành công! ✨', 'success');
      return topic;
    } catch (err) {
      console.error('Add topic error:', err);
      showToast('Không thể tạo học phần. Vui lòng thử lại.', 'error');
      throw err;
    }
  };

  const handleDeleteTopic = async (topicId: string) => {
    try {
      await mutate(() => deleteTopic(topicId));

      // RC1 Fix: Only update topics state, do NOT refetch all app data
      // Delete operation only changes topics table (1 row removed)
      // Collections, vocabularies, stats, metrics, week activity are unchanged
      setTopics(prevTopics => prevTopics.filter(t => t.id !== topicId));

      // Reset selection if deleted topic was currently selected
      if (selectedTopicId === topicId) {
        setSelectedTopicId('all');
      }

      showToast('Xóa học phần thành công! ✨', 'success');
    } catch (err) {
      if (err instanceof TopicHasVocabulariesError) {
        showToast('Không thể xóa học phần này vì vẫn còn từ vựng. Hãy xóa từ vựng bên trong trước.', 'error');
      } else if (err instanceof Error) {
        showToast(err.message, 'error');
      } else {
        showToast('Không thể xóa học phần. Vui lòng thử lại.', 'error');
      }
      throw err;
    }
  };

  const handleAddVocabulary = async (newVocab: Omit<Vocabulary, 'id'>) => {
    try {
      const createdVocab = await mutate(() => addVocabulary(newVocab));

      // Batch Fix Phase 6: Add vocabulary with default progress + targeted refetch
      // New vocabulary has no progress yet (status='new', review_count=0)
      const vocabWithDefaultProgress: Vocabulary = {
        ...createdVocab,
        status: 'new',
        review_count: 0,
        last_reviewed_at: undefined,
        next_review_at: undefined,
        interval_hours: undefined,
        again_count: 0,
        is_difficult: false,
      };

      commitVocabularies((prevVocabs) => [...prevVocabs, vocabWithDefaultProgress]);
      flushDebouncedRefresh();

      showToast('Thêm từ vựng thành công! ✨', 'success');
    } catch (err) {
      console.error('Add vocabulary error:', err);
      showToast('Không thể thêm từ vựng. Vui lòng thử lại.', 'error');
      throw err;
    }
  };

  const handleUpdateVocabulary = async (
    vocabId: string,
    updates: VocabularyUpdate
  ): Promise<void> => {
    try {
      await mutate(() => updateVocabulary(vocabId, updates));

      commitVocabularies((currentVocabularies) =>
        currentVocabularies.map((vocabulary) =>
          vocabulary.id === vocabId
            ? { ...vocabulary, ...updates }
            : vocabulary
        )
      );
      flushDebouncedRefresh();

      showToast(
        'Cập nhật từ vựng thành công! ✨',
        'success'
      );
    } catch (err) {
      console.error('Update vocabulary error:', err);

      showToast(
        err instanceof Error
          ? err.message
          : 'Không thể cập nhật từ vựng. Vui lòng thử lại.',
        'error'
      );

      throw err;
    }
  };

  const handleBulkAddVocabularies = async (items: Omit<Vocabulary, 'id'>[]) => {
    try {
      const createdVocabs = await mutate(() => bulkAddVocabularies(items));

      // Batch Fix Phase 7: Add all vocabularies with default progress + targeted refetch
      // New vocabularies have no progress yet (status='new', review_count=0)
      const vocabsWithDefaultProgress: Vocabulary[] = createdVocabs.map((vocab) => ({
        ...vocab,
        status: 'new' as const,
        review_count: 0,
        last_reviewed_at: undefined,
        next_review_at: undefined,
        interval_hours: undefined,
        again_count: 0,
        is_difficult: false,
      }));

      commitVocabularies((prevVocabs) => [...prevVocabs, ...vocabsWithDefaultProgress]);
      flushDebouncedRefresh();

      showToast(`Import thành công ${createdVocabs.length} từ vựng! ✨`, 'success');
    } catch (err) {
      console.error('Bulk add vocabularies error:', err);
      showToast('Không thể import từ vựng. Vui lòng thử lại.', 'error');
      throw err;
    }
  };

  const handleDeleteVocabulary = async (vocabId: string) => {
    try {
      await mutate(() => deleteVocabulary(vocabId));

      // Batch Fix Phase 8: Remove vocabulary from state + targeted refetch
      // Deletion affects vocabulary count, so stats and metrics must be refetched
      commitVocabularies((prevVocabs) => prevVocabs.filter((v) => v.id !== vocabId));
      flushDebouncedRefresh();

      showToast('Xóa từ vựng thành công! ✨', 'success');
    } catch (err) {
      console.error('Delete vocabulary error:', err);
      showToast('Không thể xóa từ vựng. Vui lòng thử lại.', 'error');
      throw err;
    }
  };

  // Switchers
  const handleSelectTopicForFlashcard = (topicId: string, initialStatus?: FlashcardInitialFilter) => {
    setSelectedTopicId(topicId);
    setInitialFlashcardStatus(initialStatus);
    setActiveTab('flashcard');
  };

  const handleSelectTopicForSynonyms = (topicId: string) => {
    setSelectedTopicId(topicId);
    setActiveTab('synonyms');
  };

  const handleReviewDue = useCallback((dueVocabularyIds: string[]) => {
    if (dueVocabularyIds.length === 0) return;
    setSelectedTopicId('all');
    setInitialFlashcardStatus('due');
    setActiveTab('flashcard');
  }, []);

  const handleNoDueVocabulary = useCallback(() => {
    showToast('Các từ đến hạn đã được cập nhật.', 'info');
  }, [showToast]);

  const isReviewReminderBlocked =
    activeTab === 'flashcard' ||
    activeTab === 'synonyms' ||
    isAddModalOpen ||
    isCollectionModalOpen ||
    isExcelModalOpen ||
    isSqlModalOpen ||
    isGuideModalOpen ||
    isTourOpen ||
    editingVocabulary !== null;

  const {
    isOpen: isReviewReminderOpen,
    dueCount: reviewReminderDueCount,
    handleSnooze: handleReviewReminderSnooze,
    handleReviewNow: handleReviewReminderNow,
  } = useReviewReminder({
    authStatus,
    dataStatus,
    authUserId,
    dashboardDueCount: dashboardMetrics?.dueVocabulary ?? null,
    vocabularies,
    lastDataLoadedAt,
    lastStudySessionCompletedAt,
    isBlocked: isReviewReminderBlocked,
    onReviewNow: handleReviewDue,
    onNoDueVocabulary: handleNoDueVocabulary,
  });

  const [isExportingCSV, setIsExportingCSV] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  // Onboarding handlers & auto-tour trigger
  const handleOpenGuideModal = useCallback((tab: GuideModalTab = 'roadmap') => {
    setGuideModalTab(tab);
    setIsGuideModalOpen(true);
  }, []);

  const handleCompleteTour = useCallback(() => {
    markOnboardingTourCompleted(authUserId);
    setIsTourOpen(false);
    setOnboardingStorageTick((t) => t + 1);
  }, [authUserId]);

  const handleDismissChecklist = useCallback(() => {
    dismissOnboardingChecklist(authUserId);
    setOnboardingStorageTick((t) => t + 1);
  }, [authUserId]);

  const handleSelectNavTab = useCallback(
    (tab: 'dashboard' | 'flashcard' | 'synonyms' | 'vocab-manager' | 'toeic-tests' | 'games') => {
      if (tab === 'games' && authUserId) {
        markOnboardingGamePlayed(authUserId);
        setOnboardingStorageTick((t) => t + 1);
      }
      if (tab === 'games') router.push('/app/games');
      else setActiveTab(tab);
    },
    [authUserId, router]
  );

  const handleSeedStarterPack = useCallback(async () => {
    const owner = authUserIdRef.current;
    const generation = ratingIdentityGenerationRef.current;
    const isCurrent = () => mountedRef.current && owner === authUserIdRef.current && generation === ratingIdentityGenerationRef.current;
    if (!owner || dataStatusRef.current !== 'success' || starterLockRef.current) return;
    starterLockRef.current = true;
    setIsSeedingStarterPack(true);
    try {
      let starterCollection = collections.find(
        (c) => c.title.trim().toLowerCase() === STARTER_COLLECTION_TITLE.toLowerCase()
      );
      if (!starterCollection) {
        starterCollection = await mutate(() => addCollection({
          title: STARTER_COLLECTION_TITLE,
          description: STARTER_COLLECTION_DESCRIPTION,
        }));
        if (!isCurrent()) return;
        setCollections((prev) => [...prev, starterCollection!]);
      }

      let starterTopic = topics.find(
        (t) =>
          t.collection_id === starterCollection!.id &&
          t.title.trim().toLowerCase() === STARTER_TOPIC_TITLE.toLowerCase()
      );
      if (!starterTopic) {
        starterTopic = await mutate(() => addTopic({
          collection_id: starterCollection.id,
          title: STARTER_TOPIC_TITLE,
          description: STARTER_TOPIC_DESCRIPTION,
          icon: 'Sparkles',
          category: 'Starter',
        }));
        if (!isCurrent()) return;
        setTopics((prev) => [...prev, starterTopic!]);
      }

      const existingWords = new Set(
        vocabularies
          .filter((v) => v.topic_id === starterTopic!.id)
          .map((v) => v.word.trim().toLowerCase())
      );
      const toInsert = STARTER_VOCABULARIES.filter(
        (item) => !existingWords.has(item.word.trim().toLowerCase())
      ).map((item) => ({
        ...item,
        topic_id: starterTopic!.id,
      }));

      if (toInsert.length > 0) {
        const created = await mutate(() => bulkAddVocabularies(toInsert));
        if (!isCurrent()) return;
        const withDefaults: Vocabulary[] = created.map((vocab) => ({
          ...vocab,
          status: 'new' as const,
          review_count: 0,
          last_reviewed_at: undefined,
          next_review_at: undefined,
          interval_hours: undefined,
          again_count: 0,
          is_difficult: false,
        }));
        commitVocabularies((prev) => [...prev, ...withDefaults]);
        flushDebouncedRefresh();
        showToast(
          `Đã nạp ${created.length} từ TOEIC mẫu! Bạn có thể bấm "Học Flashcards" ngay.`,
          'success'
        );
      } else {
        showToast('Bộ 15 từ TOEIC mẫu đã có sẵn trong kho của bạn.', 'info');
      }
    } catch (err) {
      if (!isCurrent()) return;
      console.error('Seed starter pack error:', err);
      showToast('Không thể nạp bộ từ mẫu lúc này. Vui lòng thử lại.', 'error');
    } finally {
      if (isCurrent()) { starterLockRef.current = false; setIsSeedingStarterPack(false); }
    }
  }, [
    collections,
    commitVocabularies,
    flushDebouncedRefresh,
    mutate,
    showToast,
    topics,
    vocabularies,
  ]);

  const handleOpenExcelImportFromGuide = useCallback(() => {
    if (!authUserIdRef.current || dataStatusRef.current !== 'success') return;
    setIsGuideModalOpen(false);
    if (collections.length === 0) {
      setCollectionModalMode('collection');
      setCollectionModalDefaultId(undefined);
      setIsCollectionModalOpen(true);
      showToast('Tạo một bộ từ trước, sau đó mở Nhập Excel để chọn hoặc tạo học phần.', 'info');
      return;
    }
    setDefaultModalTopicId(topics[0]?.id);
    setIsExcelModalOpen(true);
  }, [collections.length, showToast, topics]);

  const isOnboardingChecklistHidden =
    onboardingStorageTick >= 0 && isOnboardingChecklistDismissed(authUserId);
  const onboardingHasPlayedGame =
    onboardingStorageTick >= 0 && hasPlayedOnboardingGame(authUserId);
  const onboardingHasStudied = Boolean(
    dashboardMetrics?.studiedToday ||
      (dashboardMetrics?.studyStreak ?? 0) > 0 ||
      (dashboardMetrics?.reviewsToday ?? 0) > 0 ||
      (dashboardMetrics?.newVocabularyStudiedToday ?? 0) > 0 ||
      (dashboardMetrics?.toeicAttemptsToday ?? 0) > 0 ||
      vocabularies.some((v) => (v.review_count ?? 0) > 0 || v.status === 'learning' || v.status === 'mastered')
  );
  const shouldShowOnboardingChecklist =
    authStatus === 'authenticated' &&
    dataStatus === 'success' &&
    !isOnboardingChecklistHidden &&
    !(vocabularies.length > 0 && onboardingHasStudied && onboardingHasPlayedGame);

  // Auto-open the 4-step spotlight tour once for brand-new accounts
  useEffect(() => {
    if (
      authStatus !== 'authenticated' ||
      dataStatus !== 'success' ||
      isLoadingDashboardMetrics ||
      !authUserId ||
      activeTab !== 'dashboard' || isGuideModalOpen || isTourOpen
    ) {
      return;
    }
    if (autoTourCheckedUserRef.current === authUserId) return;
    const eligible = shouldAutoStartOnboardingTour({
      userId: authUserId,
      totalVocabularies: vocabularies.length,
      studiedToday: onboardingHasStudied,
      studyStreak: dashboardMetrics?.studyStreak ?? 0,
    });
    if (!eligible) return;

    const timer = window.setTimeout(() => {
      autoTourCheckedUserRef.current = authUserId;
      setIsTourOpen(true);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    activeTab,
    authStatus,
    authUserId,
    dashboardMetrics?.studyStreak,
    dataStatus,
    isLoadingDashboardMetrics,
    isGuideModalOpen,
    isTourOpen,
    onboardingHasStudied,
    vocabularies.length,
  ]);
  const [isExportingJSON, setIsExportingJSON] = useState(false);

  const handleExportCSV = async () => {
    if (isExportingCSV) return;
    setIsExportingCSV(true);
    try {
      await exportVocabulariesAsCSV();
      showToast('Xuất file CSV thành công! ✨', 'success');
    } catch (err) {
      console.error('Export CSV error:', err);
      showToast('Không thể xuất file CSV. Vui lòng thử lại.', 'error');
    } finally {
      setIsExportingCSV(false);
    }
  };

  const handleExportExcel = async (scope: VocabularyExportScope) => {
    if (isExportingExcel) return;

    setIsExportingExcel(true);
    try {
      const { exportVocabulariesToExcel } = await import('../../lib/excelUtils');
      const exportedCount = exportVocabulariesToExcel({
        vocabularies,
        topics,
        collections,
        scope,
      });

      if (exportedCount === 0) {
        const emptyMessage = scope.type === 'section'
          ? 'Section này chưa có từ vựng để export.'
          : scope.type === 'collection'
            ? 'Collection này chưa có từ vựng để export.'
            : 'Không có từ vựng nào để export.';
        showToast(emptyMessage, 'info');
        return;
      }

      showToast(`Xuất Excel thành công ${exportedCount} từ vựng! ✨`, 'success');
    } catch (err) {
      console.error('Export Excel error:', err);
      showToast('Không thể xuất file Excel. Vui lòng thử lại.', 'error');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportJSON = async () => {
    if (isExportingJSON) return;
    setIsExportingJSON(true);
    try {
      await exportBackupAsJSON();
      showToast('Xuất file JSON backup thành công! ✨', 'success');
    } catch (err) {
      console.error('Export JSON error:', err);
      showToast('Không thể xuất file JSON backup. Vui lòng thử lại.', 'error');
    } finally {
      setIsExportingJSON(false);
    }
  };

  // Authentication remains the boundary; independent content need not await vocabulary.
  const hasSuccessfulData = lastDataLoadedAt !== null;
  const isInitialDataPending = !hasSuccessfulData && (dataStatus === 'idle' || dataStatus === 'loading');

  if (authStatus === 'loading' || !authUserId) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FFF9FA] space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#F472B6] to-[#FF85A1] p-0.5 animate-bounce shadow-lg shadow-pink-100">
          <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center text-[#F472B6] font-extrabold text-xl">
            🌸
          </div>
        </div>
        <p className="text-xs font-bold text-[#F472B6] animate-pulse">
          Đang xác thực...
        </p>
      </div>
    );
  }

  // If unauthenticated, render null while redirecting
  if (authStatus === 'unauthenticated') {
    return null;
  }

  if (isInitialDataPending && activeTab !== 'dashboard' && activeTab !== 'toeic-tests' && activeTab !== 'vocab-manager') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FFF9FA] space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#F472B6] to-[#FF85A1] p-0.5 animate-bounce shadow-lg shadow-pink-100">
          <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center text-[#F472B6] font-extrabold text-xl">🌸</div>
        </div>
        <p className="text-xs font-bold text-[#F472B6] animate-pulse">Đang tải dữ liệu EasyTOEIC...</p>
      </div>
    );
  }

  if (dataStatus === 'error' && !hasSuccessfulData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FFF9FA] px-6 text-center">
        <div className="max-w-md rounded-2xl border border-rose-100 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-extrabold text-[#4A4A4A]">Không thể tải dữ liệu</h1>
          <p className="mt-2 text-sm text-gray-500">{dataError || 'Vui lòng thử lại.'}</p>
          <button
            type="button"
            onClick={handleManualDataRetry}
            className="mt-4 rounded-xl bg-[#F472B6] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#EC4899]"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div key={authUserId} className="min-h-screen bg-[#FFF9FA] text-[#4A4A4A] flex flex-col selection:bg-pink-200 selection:text-pink-900">
      {/* Navigation Bar */}
      <Navbar
        localProgressUserId={localProgressUserId === authUserId ? localProgressUserId : undefined}
        activeTab={activeTab}
        setActiveTab={handleSelectNavTab}
        stats={stats}
        currentStreak={currentStreak}
        streakFreezeCount={dashboardMetrics?.streakFreezeCount ?? null}
        onOpenSqlModal={() => setIsSqlModalOpen(true)}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onOpenGuide={handleOpenGuideModal}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {dataStatus === 'error' && dataError && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>Dữ liệu hiện tại có thể đã cũ. {dataError}</span>
            <button
              type="button"
              onClick={handleManualDataRetry}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-bold text-amber-900 hover:bg-amber-100"
            >
              Thử lại
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <fieldset disabled={isInitialDataPending} aria-busy={isInitialDataPending} className="min-w-0">
            <Dashboard
              userId={authUserId}
              progressUserId={localProgressUserId === authUserId ? localProgressUserId : undefined}
              topics={topics}
              vocabularies={vocabularies}
              stats={stats}
              dashboardMetrics={dashboardMetrics}
              weekActivity={weekActivity}
              isLoadingMetrics={isLoadingDashboardMetrics || isInitialDataPending}
              isLoadingWeekActivity={isLoadingWeekActivity || isInitialDataPending}
              onSelectTopicForFlashcard={handleSelectTopicForFlashcard}
              onSelectTopicForSynonyms={handleSelectTopicForSynonyms}
              onOpenToeicTests={() => setActiveTab('toeic-tests')}
              onOpenCollectionModal={() => {
                setCollectionModalMode('collection');
                setCollectionModalDefaultId(undefined);
                setIsCollectionModalOpen(true);
              }}
            onboardingSlot={
              shouldShowOnboardingChecklist ? (
                <OnboardingChecklistCard
                  hasVocabulary={vocabularies.length > 0}
                  hasStudied={onboardingHasStudied}
                  hasPlayedGame={onboardingHasPlayedGame}
                  isSeedingStarterPack={isSeedingStarterPack}
                  onSeedStarterPack={() => void handleSeedStarterPack()}
                  onOpenAiExcelGuide={() => handleOpenGuideModal('ai-excel')}
                  onStartFlashcard={() => handleSelectTopicForFlashcard('all')}
                  onOpenToeicTests={() => handleSelectNavTab('toeic-tests')}
                  onOpenGames={() => handleSelectNavTab('games')}
                  onStartTour={() => setIsTourOpen(true)}
                  onDismiss={handleDismissChecklist}
                />
              ) : undefined
            }
              onUpdateProgress={handleUpdateProgress}
            />
          </fieldset>
        )}

        {activeTab === 'flashcard' && (
          <FlashcardMode
            userId={authUserId}
            vocabularies={vocabularies}
            topics={topics}
            selectedTopicId={selectedTopicId}
            initialStatus={initialFlashcardStatus}
            onUpdateProgress={handleUpdateProgress}
            onBackToDashboard={() => setActiveTab('dashboard')}
            onSwitchToSynonyms={handleSelectTopicForSynonyms}
            onStudySessionCompleted={() => setLastStudySessionCompletedAt(Date.now())}
            onDeleteVocabulary={handleDeleteVocabulary}
            onEditVocabulary={handleUpdateVocabulary}
          />
        )}

        {activeTab === 'toeic-tests' && (
          <div className="space-y-5">
            <ToeicCatalogIntro />
            <ToeicTestCatalog
              embedded
              hideIntro
              onOpenVocabTopic={({ year, testName }) => {
                setVocabFocusTarget({ collectionTitle: String(year), topicTitle: testName });
                setActiveTab('vocab-manager');
              }}
            />
          </div>
        )}

        {activeTab === 'games' && <GameLobby embedded />}

        {activeTab === 'synonyms' && (
          <SynonymPractice
            vocabularies={vocabularies}
            topics={topics}
            collections={collections}
            selectedTopicId={selectedTopicId}
            onOpenEditVocabulary={setEditingVocabulary}
            onOpenVocabularyManager={() => setActiveTab('vocab-manager')}
          />
        )}

        {activeTab === 'vocab-manager' && (
          <fieldset disabled={isInitialDataPending} aria-busy={isInitialDataPending} className="min-w-0">
            <VocabManager
              isLoading={isInitialDataPending}
              collections={collections}
              topics={topics}
              vocabularies={vocabularies}
              onUpdateStatus={handleUpdateProgress}
              onDeleteVocabulary={handleDeleteVocabulary}
              onEditVocabulary={handleUpdateVocabulary}
              onDeleteTopic={handleDeleteTopic}
              onDeleteCollection={handleDeleteCollection}
              onUpdateTopic={handleUpdateTopic}
              onUpdateCollection={handleUpdateCollection}
              onSelectTopicForFlashcard={handleSelectTopicForFlashcard}
              onSelectTopicForSynonyms={handleSelectTopicForSynonyms}
              onOpenAddModalWithTopic={(topicId) => {
                setDefaultModalTopicId(topicId);
                setIsAddModalOpen(true);
              }}
              onOpenExcelModalWithTopic={(topicId) => {
                setDefaultModalTopicId(topicId);
                setIsExcelModalOpen(true);
              }}
              onOpenCollectionModal={() => {
                setCollectionModalMode('collection');
                setCollectionModalDefaultId(undefined);
                setIsCollectionModalOpen(true);
              }}
              onOpenSectionModal={(collectionId) => {
                setCollectionModalMode('section');
                setCollectionModalDefaultId(collectionId);
                setIsCollectionModalOpen(true);
              }}
              onOpenSqlModal={() => setIsSqlModalOpen(true)}
              onExportCSV={handleExportCSV}
              onExportExcel={handleExportExcel}
              onExportJSON={handleExportJSON}
              isExportingCSV={isExportingCSV}
              isExportingExcel={isExportingExcel}
              isExportingJSON={isExportingJSON}
              focusTarget={vocabFocusTarget}
            />
          </fieldset>
        )}
      </main>

      {/* Modals */}
      {isAddModalOpen && (
        <AddVocabModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          topics={topics}
          defaultTopicId={defaultModalTopicId}
          onAddVocabulary={handleAddVocabulary}
        />
      )}

      {Boolean(editingVocabulary) && (
        <AddVocabModal
          key={editingVocabulary?.id ?? 'edit-vocabulary-modal'}
          isOpen={Boolean(editingVocabulary)}
          onClose={() => setEditingVocabulary(null)}
          topics={topics}
          mode="edit"
          editVocabulary={editingVocabulary ?? undefined}
          onEditVocabulary={handleUpdateVocabulary}
        />
      )}

      {isCollectionModalOpen && (
        <CollectionModal
          isOpen={isCollectionModalOpen}
          onClose={() => setIsCollectionModalOpen(false)}
          mode={collectionModalMode}
          collections={collections}
          defaultCollectionId={collectionModalDefaultId}
          onAddCollection={handleAddCollection}
          onAddTopic={handleAddTopic}
        />
      )}

      {isExcelModalOpen && (
        <ExcelImportModal
          isOpen={isExcelModalOpen}
          onClose={() => setIsExcelModalOpen(false)}
          collections={collections}
          topics={topics}
          defaultTopicId={defaultModalTopicId}
          onBulkAddVocabularies={handleBulkAddVocabularies}
          onAddTopic={handleAddTopic}
          onOpenAiExcelGuide={() => handleOpenGuideModal('ai-excel')}
        />
      )}

      {isGuideModalOpen && (
      <OnboardingGuideModal
        isOpen={isGuideModalOpen}
        initialTab={guideModalTab}
        hasVocabulary={vocabularies.length > 0}
        isSeedingStarterPack={isSeedingStarterPack}
        onClose={() => setIsGuideModalOpen(false)}
        onStartTour={() => {
          setActiveTab('dashboard');
          setIsTourOpen(true);
        }}
        onOpenExcelImport={dataStatus === 'success' ? handleOpenExcelImportFromGuide : undefined}
        onSeedStarterPack={dataStatus === 'success' ? () => void handleSeedStarterPack() : undefined}
      />

      )}

      {isTourOpen && (
      <OnboardingSpotlightTour
        isOpen={isTourOpen}
        onComplete={handleCompleteTour}
        onOpenAiExcelGuide={() => handleOpenGuideModal('ai-excel')}
      />

      )}

      {isSqlModalOpen && (
        <SqlScriptModal
          isOpen={isSqlModalOpen}
          onClose={() => setIsSqlModalOpen(false)}
        />
      )}

      {isReviewReminderOpen && (
        <ReviewReminderPopup
          isOpen={isReviewReminderOpen}
          dueCount={reviewReminderDueCount}
          onSnooze={handleReviewReminderSnooze}
          onReviewNow={handleReviewReminderNow}
        />
      )}

      {/* Footer */}
      <footer className="border-t border-[#FCE7F3] bg-white/70 py-6 text-center text-xs text-gray-500 mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-center gap-3">
          <p className="font-medium text-gray-600">
            EasyTOEIC — Nâng cao từ vựng TOEIC với Spaced Repetition & Giao diện Tối giản, Sạch sẽ
          </p>
        </div>
      </footer>
    </div>
  );
}
