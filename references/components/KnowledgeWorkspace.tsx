'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ARTICLES_CATALOG, getArticleDetail } from '@/lib/knowledge-data';
import {
  clearContinueReading,
  DEFAULT_FILTERS,
  INITIAL_LEARNING_STATE,
  parseStoredLearningState,
  saveReadingPosition,
  STORAGE_KEY,
  toggleFavoriteState,
  toggleReadState,
} from '@/lib/knowledge-logic';
import {
  LibraryFilters,
  SyncStatus,
  UserLearningState,
} from '@/lib/knowledge-types';
import AppShell from './AppShell';
import ArticleReaderView from './ArticleReaderView';
import LibraryView from './LibraryView';

const THEME_STORAGE_KEY = 'easytoeic_theme_v1';

export default function KnowledgeWorkspace() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [learningState, setLearningState] = useState<UserLearningState>(
    INITIAL_LEARNING_STATE
  );
  const [hasHydrated, setHasHydrated] = useState(false);

  // Filters are kept at workspace level so returning from an article preserves them verbatim
  const [filters, setFilters] = useState<LibraryFilters>(DEFAULT_FILTERS);
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);
  const [targetSectionId, setTargetSectionId] = useState<string | undefined>(
    undefined
  );

  // Simulated states
  const [isLoading, setIsLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const syncTimerRef = useRef<number | null>(null);
  const loadingTimerRef = useRef<number | null>(null);

  // Hydrate persisted localStorage state & theme after mount without synchronous setState in effect
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme === 'dark' || savedTheme === 'light') {
          setTheme(savedTheme);
        }
        const rawState = window.localStorage.getItem(STORAGE_KEY);
        const parsed = parseStoredLearningState(rawState);
        if (parsed) {
          setLearningState(parsed);
        }
      } catch {
        // Ignore storage errors in restricted environments
      } finally {
        setHasHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Apply Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Persist learning state whenever updated after hydration
  useEffect(() => {
    if (!hasHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(learningState));
    } catch {
      // Ignore storage errors
    }
  }, [learningState, hasHydrated]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
      if (loadingTimerRef.current !== null) window.clearTimeout(loadingTimerRef.current);
    };
  }, []);

  const triggerSimulatedSync = useCallback(() => {
    setSyncStatus('saving');
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      setSyncStatus('synced');
    }, 450);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleOpenArticle = useCallback(
    (articleId: string, sectionId?: string) => {
      const detail = getArticleDetail(articleId);
      if (!detail) return;

      setActiveArticleId(articleId);
      setTargetSectionId(sectionId);

      // Record lastReading to either requested section or first section (does NOT mark as read!)
      const matchedSection = sectionId
        ? detail.sections.find((s) => s.id === sectionId)
        : detail.sections[0];

      if (matchedSection) {
        setLearningState((prev) =>
          saveReadingPosition(prev, {
            articleId: detail.id,
            sectionId: matchedSection.id,
            sectionTitle: matchedSection.title,
            updatedAt: 'Vừa xong',
          })
        );
        triggerSimulatedSync();
      }
    },
    [triggerSimulatedSync]
  );

  const handleBackToLibrary = useCallback(() => {
    setActiveArticleId(null);
    setTargetSectionId(undefined);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleToggleFavorite = useCallback(
    (articleId: string) => {
      setLearningState((prev) => toggleFavoriteState(prev, articleId));
      triggerSimulatedSync();
    },
    [triggerSimulatedSync]
  );

  const handleToggleRead = useCallback(
    (articleId: string) => {
      setLearningState((prev) => toggleReadState(prev, articleId));
      triggerSimulatedSync();
    },
    [triggerSimulatedSync]
  );

  const handleSaveSection = useCallback(
    (articleId: string, sectionId: string, sectionTitle: string) => {
      setLearningState((prev) => {
        if (
          prev.lastReading?.articleId === articleId &&
          prev.lastReading?.sectionId === sectionId
        ) {
          return prev;
        }
        return saveReadingPosition(prev, {
          articleId,
          sectionId,
          sectionTitle,
          updatedAt: 'Vừa xong',
        });
      });
      triggerSimulatedSync();
    },
    [triggerSimulatedSync]
  );

  const handleClearContinueReading = useCallback(() => {
    setLearningState((prev) => clearContinueReading(prev));
    triggerSimulatedSync();
  }, [triggerSimulatedSync]);

  const handleClearFavorites = useCallback(() => {
    setLearningState((prev) => ({ ...prev, favoriteIds: [] }));
    setFilters({ ...DEFAULT_FILTERS, status: 'favorite' });
    setActiveArticleId(null);
    triggerSimulatedSync();
  }, [triggerSimulatedSync]);

  const handleSimulateLoading = useCallback(() => {
    setActiveArticleId(null);
    setIsLoading(true);
    if (loadingTimerRef.current !== null) {
      window.clearTimeout(loadingTimerRef.current);
    }
    loadingTimerRef.current = window.setTimeout(() => {
      setIsLoading(false);
    }, 1400);
  }, []);

  const handleSimulateSyncError = useCallback(() => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    setSyncStatus('error');
  }, []);

  const handleResetDemoData = useCallback(() => {
    setLearningState(INITIAL_LEARNING_STATE);
    setFilters(DEFAULT_FILTERS);
    setActiveArticleId(null);
    setTargetSectionId(undefined);
    setIsLoading(false);
    triggerSimulatedSync();
  }, [triggerSimulatedSync]);

  const activeArticleDetail = useMemo(
    () => (activeArticleId ? getArticleDetail(activeArticleId) : null),
    [activeArticleId]
  );

  const relatedArticles = useMemo(() => {
    if (!activeArticleDetail) return [];
    return activeArticleDetail.relatedIds
      .map((id) => ARTICLES_CATALOG.find((item) => item.id === id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [activeArticleDetail]);

  return (
    <AppShell
      theme={theme}
      onToggleTheme={handleToggleTheme}
      onNavigateKnowledgeHome={handleBackToLibrary}
      onSimulateLoading={handleSimulateLoading}
      onSimulateSyncError={handleSimulateSyncError}
      onClearContinueReading={handleClearContinueReading}
      onClearFavorites={handleClearFavorites}
      onResetDemoData={handleResetDemoData}
    >
      {activeArticleDetail ? (
        <ArticleReaderView
          article={activeArticleDetail}
          relatedArticles={relatedArticles}
          isFavorite={learningState.favoriteIds.includes(activeArticleDetail.id)}
          isRead={learningState.readIds.includes(activeArticleDetail.id)}
          initialSectionId={targetSectionId}
          syncStatus={syncStatus}
          onRetrySync={triggerSimulatedSync}
          onBackToLibrary={handleBackToLibrary}
          onToggleFavorite={() => handleToggleFavorite(activeArticleDetail.id)}
          onToggleRead={() => handleToggleRead(activeArticleDetail.id)}
          onSaveSection={(sectionId, sectionTitle) =>
            handleSaveSection(activeArticleDetail.id, sectionId, sectionTitle)
          }
          onOpenRelated={(relId) => handleOpenArticle(relId)}
        />
      ) : (
        <LibraryView
          articles={ARTICLES_CATALOG}
          filters={filters}
          learningState={learningState}
          isLoading={isLoading}
          syncStatus={syncStatus}
          onRetrySync={triggerSimulatedSync}
          onFiltersChange={setFilters}
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          onOpenArticle={handleOpenArticle}
          onToggleFavorite={handleToggleFavorite}
          onClearContinueReading={handleClearContinueReading}
        />
      )}
    </AppShell>
  );
}
