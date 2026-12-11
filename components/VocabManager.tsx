'use client';

/*
 * Quick-filter collection chips ported from Lucian UX/UI Prompt (#019 Interest chips).
 * Copyright (c) Lucian Labs — MIT License (https://lucianlabs.dev/uxui-prompt)
 */
import '../features/synonym-practice/components/lucian-synonym.css';
import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import {
  Plus,
  Search,
  MoreVertical,
  Edit3,
  Pencil,
  Trash2,
  List,
  Upload,
  BookOpen,
  Volume2,
  Lock,
  ChevronRight,
  FolderPlus,
  FileSpreadsheet,
  X,
  ChevronDown,
  Layers,
  Sparkles,
  Download,
  Gamepad2,
  GitCompareArrows,
  CheckCircle2,
  FolderOpen,
} from 'lucide-react';
import { Pip } from './mascot/Pip';
import { Collection, Vocabulary, Topic, LearningStatus } from '../lib/types';
import type { VocabularyExportScope } from '../lib/excelUtils';
import { usePrefersReducedMotion } from '../hooks/use-prefers-reduced-motion';

const AddVocabModal = dynamic(() => import('./AddVocabModal').then(mod => mod.AddVocabModal));
const GameContributionModal = dynamic(() => import('../features/games/components/GameContributionModal').then(mod => mod.GameContributionModal));

type VocabularyUpdate = Partial<Pick<Vocabulary,
  'word' | 'phonetic_uk' | 'phonetic_us' | 'part_of_speech' |
  'meaning' | 'example' | 'example_translation' | 'synonyms' |
  'collocations' | 'audio_url' | 'note'
>>;

interface VocabManagerProps {
  isLoading?: boolean;
  collections: Collection[];
  topics: Topic[];
  vocabularies: Vocabulary[];
  onUpdateStatus: (vocabId: string, status: LearningStatus) => void;
  onDeleteVocabulary: (vocabId: string) => Promise<void>;
  onEditVocabulary: (vocabId: string, updates: VocabularyUpdate) => Promise<void>;
  onDeleteTopic: (topicId: string) => Promise<void>;
  onDeleteCollection: (colId: string) => Promise<void>;
  onUpdateTopic?: (topicId: string, updates: Partial<Topic>) => Promise<void>;
  onUpdateCollection?: (colId: string, updates: Partial<Collection>) => Promise<void>;
  onSelectTopicForFlashcard: (topicId: string, initialStatus?: 'all' | 'new' | 'learning' | 'mastered') => void;
  onSelectTopicForSynonyms: (topicId: string) => void;
  onOpenAddModalWithTopic?: (topicId?: string) => void;
  onOpenExcelModalWithTopic?: (topicId?: string) => void;
  onOpenCollectionModal: () => void;
  onOpenSectionModal: (collectionId: string) => void;
  onOpenSqlModal: () => void;
  onExportCSV?: () => void;
  onExportExcel?: (scope: VocabularyExportScope) => void;
  onExportJSON?: () => void;
  isExportingCSV?: boolean;
  isExportingExcel?: boolean;
  isExportingJSON?: boolean;
  focusTarget?: { collectionTitle?: string; topicTitle: string } | null;
}

export const VocabManager: React.FC<VocabManagerProps> = ({
  isLoading = false,
  collections,
  topics,
  vocabularies,
  onUpdateStatus,
  onDeleteVocabulary,
  onEditVocabulary,
  onDeleteTopic,
  onDeleteCollection,
  onUpdateTopic,
  onUpdateCollection,
  onSelectTopicForFlashcard,
  onSelectTopicForSynonyms,
  onOpenAddModalWithTopic,
  onOpenExcelModalWithTopic,
  onOpenCollectionModal,
  onOpenSectionModal,
  onExportCSV,
  onExportExcel,
  isExportingCSV = false,
  isExportingExcel = false,
  focusTarget = null,
}) => {
  // Active dropdown state tracking
  const [activeManageDropdown, setActiveManageDropdown] = useState<string | null>(null);
  const [activeSectionMenu, setActiveSectionMenu] = useState<string | null>(null);
  const [activeCollectionMenu, setActiveCollectionMenu] = useState<string | null>(null);
  const [isTopCreateOpen, setIsTopCreateOpen] = useState<boolean>(false);

  // Modal view for "Xem danh sách từ"
  const [viewWordsTopic, setViewWordsTopic] = useState<Topic | null>(null);
  const [modalSearch, setModalSearch] = useState<string>('');
  const [modalStatusFilter, setModalStatusFilter] = useState<'all' | LearningStatus>('all');
  const [editingVocabulary, setEditingVocabulary] = useState<Vocabulary | null>(null);

  // Modals for Renaming
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [newCollectionTitle, setNewCollectionTitle] = useState<string>('');
  const [contributingCollection, setContributingCollection] = useState<Collection | null>(null);

  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState<string>('');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [selectedCollectionFilter, setSelectedCollectionFilter] = useState<string>('all');
  const [collapsedCollectionIds, setCollapsedCollectionIds] = useState<ReadonlySet<string>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'collection' | 'topic';
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();
  const [highlightedTopicId, setHighlightedTopicId] = useState<string | null>(null);

  useEffect(() => {
    if (!focusTarget?.topicTitle) return;
    const targetName = focusTarget.topicTitle.trim().toLowerCase();
    const targetColName = focusTarget.collectionTitle?.trim().toLowerCase();
    const matchingColIds = targetColName
      ? new Set(collections.filter((c) => c.title.trim().toLowerCase() === targetColName).map((c) => c.id))
      : null;
    const match =
      topics.find(
        (t) =>
          t.title.trim().toLowerCase() === targetName &&
          (!matchingColIds || matchingColIds.size === 0 || (t.collection_id ? matchingColIds.has(t.collection_id) : false)),
      ) ?? topics.find((t) => t.title.trim().toLowerCase() === targetName);
    if (!match) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlightedTopicId(match.id);
    if (match.collection_id) {
      setCollapsedCollectionIds((current) => {
        if (!current.has(match.collection_id!)) return current;
        const next = new Set(current);
        next.delete(match.collection_id!);
        return next;
      });
    }
    const scrollTimer = window.setTimeout(() => {
      const card = document.querySelector<HTMLElement>(`[data-vocab-topic-id="${match.id}"]`);
      card?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
    }, 120);
    const clearTimer = window.setTimeout(() => {
      setHighlightedTopicId((current) => (current === match.id ? null : current));
    }, 6000);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [collections, focusTarget, prefersReducedMotion, topics]);

  // Audio pronunciation helper
  const handleSpeak = (text: string, lang: 'en-US' | 'en-GB' = 'en-US') => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('.prevent-close-menu')) {
        return;
      }
      setActiveManageDropdown(null);
      setActiveSectionMenu(null);
      setActiveCollectionMenu(null);
      setIsTopCreateOpen(false);
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // ESC key handlers for modals
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (viewWordsTopic) {
          setViewWordsTopic(null);
        } else if (editingVocabulary) {
          setEditingVocabulary(null);
        } else if (editingCollection) {
          setEditingCollection(null);
        } else if (editingTopic) {
          setEditingTopic(null);
        }
      }
    };

    if (viewWordsTopic || editingCollection || editingTopic) {
      window.addEventListener('keydown', handleEsc);
      return () => window.removeEventListener('keydown', handleEsc);
    }
  }, [viewWordsTopic, editingVocabulary, editingCollection, editingTopic]);

  // Group topics by collection (with natural numeric sorting)
  const collectionGroupMap = useMemo(() => {
    const map = new Map<string, Topic[]>();
    
    // First initialize all collections
    collections.forEach((col) => {
      map.set(col.id, []);
    });

    // Fallback collection for unassigned topics
    map.set('unassigned', []);

    topics.forEach((t) => {
      if (t.collection_id && map.has(t.collection_id)) {
        map.get(t.collection_id)!.push(t);
      } else {
        map.get('unassigned')!.push(t);
      }
    });

    for (const [, list] of map) {
      list.sort((a, b) => a.title.localeCompare(b.title, 'en', { numeric: true, sensitivity: 'base' }));
    }

    return map;
  }, [collections, topics]);

  const totalMasteredCount = useMemo(
    () => vocabularies.filter((v) => v.status === 'mastered').length,
    [vocabularies],
  );
  const totalMasteredPercent = vocabularies.length > 0
    ? Math.round((totalMasteredCount / vocabularies.length) * 100)
    : 0;

  const activeCollectionFilter =
    selectedCollectionFilter === 'all' || collections.some((c) => c.id === selectedCollectionFilter)
      ? selectedCollectionFilter
      : 'all';

  const normalizedQuery = globalSearch.trim().toLowerCase();
  const visibleCollections = useMemo(() => {
    return collections.filter((col) => {
      if (activeCollectionFilter !== 'all' && col.id !== activeCollectionFilter) return false;
      if (!normalizedQuery) return true;
      if (col.title.toLowerCase().includes(normalizedQuery)) return true;
      const allColTopics = collectionGroupMap.get(col.id) || [];
      return allColTopics.some((t) => {
        if (t.title.toLowerCase().includes(normalizedQuery)) return true;
        return vocabularies.some(
          (v) =>
            v.topic_id === t.id &&
            (v.word.toLowerCase().includes(normalizedQuery) ||
              v.meaning.toLowerCase().includes(normalizedQuery)),
        );
      });
    });
  }, [activeCollectionFilter, collectionGroupMap, collections, normalizedQuery, vocabularies]);

  // Rename handlers
  const handleSaveRenameCollection = async () => {
    if (!editingCollection || !newCollectionTitle.trim()) return;
    if (onUpdateCollection) {
      await onUpdateCollection(editingCollection.id, { title: newCollectionTitle.trim() });
    }
    setEditingCollection(null);
    setNewCollectionTitle('');
  };

  const handleSaveRenameTopic = async () => {
    if (!editingTopic || !newTopicTitle.trim()) return;
    if (onUpdateTopic) {
      await onUpdateTopic(editingTopic.id, { title: newTopicTitle.trim() });
    }
    setEditingTopic(null);
    setNewTopicTitle('');
  };

  return (
    <div aria-busy={isLoading} className="ux-synonym space-y-6 pb-12 font-sans text-ink">

      {/* Sakura Hero Banner + 3D Mascot */}
      <section className="relative rounded-[2rem] border border-line bg-gradient-to-br from-[#FFF4F8] via-[#FCE7F3]/75 to-[#FFF9FB] p-6 shadow-[0_14px_36px_rgba(236,72,153,0.10)] dark:from-[#241623] dark:via-[#2E1A2D] dark:to-[#1C121D] sm:p-7">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem]">
          <svg
            aria-hidden="true"
            viewBox="0 0 800 220"
            preserveAspectRatio="none"
            className="h-full w-full opacity-55 dark:opacity-25"
          >
            <path
              d="M0,175 C210,120 420,210 620,138 C710,108 765,122 800,142 L800,220 L0,220 Z"
              fill="var(--tint)"
            />
            <circle cx="680" cy="48" r="54" fill="var(--accent)" fillOpacity="0.08" />
          </svg>
        </div>

        <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-[11px] font-extrabold text-accent-text shadow-2xs backdrop-blur-xs">
              <Layers className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              <span>Kho từ vựng cá nhân</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">
              Quản lý <span className="text-accent-text">kho từ vựng</span> của bạn
            </h1>
            <p className="text-sm font-medium leading-relaxed text-ink-2">
              Tổ chức từ vựng theo bộ và học phần, nhập nhanh từ Excel/AI, theo dõi tiến độ thuộc từ và vào học ngay chỉ với 1 chạm.
            </p>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {/* Global "+ Tạo mới" Action Button */}
              <div className="relative prevent-close-menu">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsTopCreateOpen(!isTopCreateOpen);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-accent px-5 text-xs font-extrabold text-on-accent shadow-[0_8px_20px_rgba(236,72,153,0.28)] transition hover:opacity-95 active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tạo mới</span>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                {/* "+ Tạo mới" Dropdown Menu */}
                {isTopCreateOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-0 mt-2 w-56 max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-2xl shadow-xl z-50 p-2 space-y-1 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsTopCreateOpen(false);
                        onOpenCollectionModal();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-tint text-ink font-semibold cursor-pointer transition-colors"
                    >
                      <FolderPlus className="w-4 h-4 text-accent-text" aria-hidden="true" />
                      <span>Tạo Bộ từ vựng</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsTopCreateOpen(false);
                        if (onOpenExcelModalWithTopic) onOpenExcelModalWithTopic();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-tint text-ink font-semibold cursor-pointer transition-colors"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-ok-text" aria-hidden="true" />
                      <span>Import File Excel</span>
                    </button>

                    <div className="border-t border-line my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsTopCreateOpen(false);
                        if (onExportCSV) onExportCSV();
                      }}
                      disabled={isExportingCSV}
                      aria-busy={isExportingCSV}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-sky-bg text-ink-2 font-semibold cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Download className="w-4 h-4 text-sky-fg" aria-hidden="true" />
                      <span>{isExportingCSV ? 'Đang xuất...' : 'Xuất CSV'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsTopCreateOpen(false);
                        onExportExcel?.({ type: 'all' });
                      }}
                      disabled={isExportingExcel}
                      aria-busy={isExportingExcel}
                      aria-label="Xuất toàn bộ từ vựng ra Excel"
                      title="Xuất toàn bộ từ vựng ra Excel"
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-ok-bg text-ink-2 font-semibold cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-ok-text" aria-hidden="true" />
                      <span>{isExportingExcel ? 'Đang xuất...' : 'Xuất Excel'}</span>
                    </button>
                  </div>
                )}
              </div>

              {onOpenExcelModalWithTopic && (
                <button
                  type="button"
                  onClick={() => onOpenExcelModalWithTopic()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface/90 px-4 text-xs font-extrabold text-ink transition hover:border-accent/50 hover:bg-tint active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <FileSpreadsheet className="w-4 h-4 text-ok-text" aria-hidden="true" />
                  <span>Import Excel</span>
                </button>
              )}
            </div>
          </div>

          <div className="hidden shrink-0 md:block">
            <Pip mood="happy" className="h-44 w-36" />
          </div>
        </div>
      </section>

      {/* 4 Compact Icon Metric Tiles */}
      <section aria-label="Thống kê kho từ vựng" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.05)]">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tint text-accent-text">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-ink-2">Bộ từ vựng</span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="text-xl font-black tabular-nums text-ink">{isLoading ? '…' : collections.length}</span>
              <span className="text-[11px] font-bold text-ink-2">bộ</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.05)]">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-bg text-sky-fg">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-ink-2">Tổng học phần</span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="text-xl font-black tabular-nums text-ink">{isLoading ? '…' : topics.length}</span>
              <span className="text-[11px] font-bold text-ink-2">chủ đề</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.05)]">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-no-bg text-no-text">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-ink-2">Tổng từ vựng</span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="text-xl font-black tabular-nums text-ink">{isLoading ? '…' : vocabularies.length}</span>
              <span className="text-[11px] font-bold text-ink-2">từ</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.05)]">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ok-bg text-ok-text">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-ink-2">Đã thuộc</span>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl font-black tabular-nums text-ok-text">{isLoading ? '…' : totalMasteredCount}</span>
              {!isLoading && vocabularies.length > 0 && (
                <span className="rounded-full bg-ok-bg px-1.5 py-0.5 text-[10px] font-extrabold text-ok-text tabular-nums">
                  {totalMasteredPercent}%
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Search & Collection Quick Filter Bar (Lucian #019 Chips) */}
      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4 shadow-[0_6px_20px_rgba(236,72,153,0.05)] sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            aria-label="Tìm nhanh bộ từ, học phần hoặc từ vựng"
            placeholder="Tìm nhanh bộ từ, học phần hoặc từ vựng..."
            className="w-full pl-10 pr-9 py-2.5 bg-canvas-2 border border-line rounded-2xl text-xs font-semibold text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-accent focus:bg-surface transition-all"
          />
          {globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-ink-3 hover:text-ink-2 hover:bg-tint cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {collections.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5" aria-label="Lọc theo bộ từ vựng">
            <button
              type="button"
              aria-pressed={activeCollectionFilter === 'all'}
              onClick={() => setSelectedCollectionFilter('all')}
              className={`u019-chip shrink-0 border ${
                activeCollectionFilter === 'all'
                  ? 'border-accent bg-accent text-on-accent'
                  : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
              }`}
            >
              <i aria-hidden="true">
                <svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.4" /></svg>
              </i>
              Tất cả ({collections.length})
            </button>
            {collections.map((col) => {
              const active = activeCollectionFilter === col.id;
              return (
                <button
                  type="button"
                  key={col.id}
                  aria-pressed={active}
                  onClick={() => setSelectedCollectionFilter(col.id)}
                  className={`u019-chip shrink-0 border ${
                    active
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
                  }`}
                >
                  <i aria-hidden="true">
                    <svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.4" /></svg>
                  </i>
                  {col.title}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Empty States */}
      {!isLoading && collections.length === 0 && (collectionGroupMap.get('unassigned') || []).length === 0 && (
        <section className="rounded-3xl border border-dashed border-accent/40 bg-surface p-10 text-center space-y-3">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-tint text-accent-text">
            <FolderOpen className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-black text-ink">Kho từ vựng của bạn đang trống</h2>
          <p className="mx-auto max-w-md text-xs font-medium leading-relaxed text-ink-2">
            Tạo bộ từ vựng đầu tiên hoặc nhập nhanh danh sách từ bằng file Excel để bắt đầu ôn Flashcard và Từ đồng nghĩa.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onOpenCollectionModal}
              className="inline-flex min-h-10 items-center gap-2 rounded-2xl bg-accent px-5 text-xs font-extrabold text-on-accent shadow-sm transition hover:opacity-95 active:scale-[0.97] cursor-pointer"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              Tạo Bộ từ vựng
            </button>
            {onOpenExcelModalWithTopic && (
              <button
                type="button"
                onClick={() => onOpenExcelModalWithTopic()}
                className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-line bg-canvas-2 px-4 text-xs font-extrabold text-ink transition hover:border-accent/50 hover:bg-tint active:scale-[0.97] cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4 text-ok-text" aria-hidden="true" />
                Import Excel
              </button>
            )}
          </div>
        </section>
      )}

      {!isLoading && collections.length > 0 && visibleCollections.length === 0 && (
        <section className="rounded-3xl border border-dashed border-line bg-surface p-8 text-center space-y-2.5">
          <Search className="mx-auto h-8 w-8 text-ink-3" aria-hidden="true" />
          <h2 className="text-base font-extrabold text-ink">Không tìm thấy kết quả phù hợp</h2>
          <p className="text-xs font-medium text-ink-2">
            Thử từ khóa khác hoặc xóa bộ lọc hiện tại để xem toàn bộ kho từ vựng.
          </p>
          <button
            type="button"
            onClick={() => {
              setGlobalSearch('');
              setSelectedCollectionFilter('all');
            }}
            className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-tint px-4 text-xs font-extrabold text-accent-text transition hover:bg-tint-2 active:scale-[0.97] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Xóa bộ lọc
          </button>
        </section>
      )}

      {/* Collections List Rendering */}
      <div className="space-y-7">
        {visibleCollections.map((col) => {
          const allColTopics = collectionGroupMap.get(col.id) || [];
          const colMatchesQuery = normalizedQuery.length > 0 && col.title.toLowerCase().includes(normalizedQuery);
          const colTopics = normalizedQuery
            ? colMatchesQuery
              ? allColTopics
              : allColTopics.filter((t) => {
                  if (t.title.toLowerCase().includes(normalizedQuery)) return true;
                  return vocabularies.some(
                    (v) =>
                      v.topic_id === t.id &&
                      (v.word.toLowerCase().includes(normalizedQuery) ||
                        v.meaning.toLowerCase().includes(normalizedQuery)),
                  );
                })
            : allColTopics;

          if (normalizedQuery && !colMatchesQuery && colTopics.length === 0) return null;

          const isCollapsed = !normalizedQuery && collapsedCollectionIds.has(col.id);
          const toggleCollapse = () => {
            setCollapsedCollectionIds((current) => {
              const next = new Set(current);
              if (next.has(col.id)) next.delete(col.id);
              else next.add(col.id);
              return next;
            });
          };
          
          // Calculate total words and mastered words for collection
          const colTopicIds = new Set(allColTopics.map((t) => t.id));
          const colVocabs = vocabularies.filter((v) => colTopicIds.has(v.topic_id));
          const colMasteredCount = colVocabs.filter((v) => v.status === 'mastered').length;

          return (
            <section key={col.id} className="space-y-4 rounded-3xl border border-line bg-surface/65 p-4 sm:p-5">
              
              {/* Collection Header Row (Collapsible) */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleCollapse}
                  aria-expanded={!isCollapsed}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left group/col cursor-pointer"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-tint text-accent-text transition-transform group-hover/col:scale-105">
                    {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-black text-ink group-hover/col:text-accent-text transition-colors truncate">
                        {col.title}
                      </h3>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-canvas-2 text-ink-2 text-[10px] font-bold border border-line shrink-0">
                        <Lock className="w-2.5 h-2.5 text-ink-3" aria-hidden="true" />
                        <span>Riêng tư</span>
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-2 font-medium tabular-nums">
                      {allColTopics.length} học phần · {colVocabs.length} từ · <span className="font-bold text-ok-text">{colMasteredCount} đã thuộc</span>
                    </p>
                  </div>
                </button>

                {/* Collection '...' Menu Button */}
                <div className="relative prevent-close-menu">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveCollectionMenu(activeCollectionMenu === col.id ? null : col.id);
                    }}
                    className="p-2 rounded-xl bg-canvas-2 hover:bg-tint text-ink-2 hover:text-accent-text transition-colors cursor-pointer border border-line"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {/* Dropdown Menu for Collection */}
                  {activeCollectionMenu === col.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 mt-2 w-48 bg-surface border border-line rounded-2xl shadow-xl z-40 p-1.5 space-y-1 text-xs"
                    >
                      <button
                        onClick={() => {
                          setActiveCollectionMenu(null);
                          setEditingCollection(col);
                          setNewCollectionTitle(col.title);
                        }}
                        className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-tint text-ink-2 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-sky-fg" />
                        <span>Đổi tên Bộ từ vựng</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveCollectionMenu(null);
                          onOpenSectionModal(col.id);
                        }}
                        className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-tint text-ink-2 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-ok-text" />
                        <span>Thêm học phần vào bộ</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveCollectionMenu(null);
                          setContributingCollection(col);
                        }}
                        className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-tint text-ink-2 cursor-pointer"
                      >
                        <Gamepad2 className="w-3.5 h-3.5 text-accent-text" />
                        <span>Đóng góp vào Game</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveCollectionMenu(null);
                          onExportExcel?.({
                            type: 'collection',
                            collectionId: col.id,
                            collectionTitle: col.title,
                          });
                        }}
                        disabled={isExportingExcel}
                        aria-busy={isExportingExcel}
                        aria-label={`Xuất Excel bộ từ vựng ${col.title}`}
                        title="Xuất Excel bộ từ vựng này"
                        className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-ok-bg text-ink-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Download className="w-3.5 h-3.5 text-ok-text" />
                        <span>Xuất Excel</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveCollectionMenu(null);
                          setDeleteConfirm({ kind: 'collection', id: col.id, title: col.title });
                        }}
                        className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-bg text-rose-fg cursor-pointer border-t border-rose-fg/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa Bộ từ vựng</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Grid of Section Cards under this collection */}
              {!isCollapsed && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                
                {colTopics.map((topic) => {
                  const topicVocabs = vocabularies.filter((v) => v.topic_id === topic.id);
                  const totalWords = topicVocabs.length;
                  const studiedCount = topicVocabs.filter((v) => (v.review_count ?? 0) > 0).length;
                  const studiedProgress = totalWords > 0
                    ? Math.round((studiedCount / totalWords) * 100)
                    : 0;

                  return (
                    <div
                      key={topic.id}
                      data-vocab-topic-id={topic.id}
                      className={`group relative bg-surface hover:bg-canvas-2/40 border rounded-2xl p-5 flex flex-col justify-between space-y-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 motion-reduce:transform-none ${
                        highlightedTopicId === topic.id
                          ? 'border-accent ring-2 ring-accent/60 shadow-lg shadow-card/70'
                          : 'border-line hover:border-accent shadow-[0_4px_14px_rgba(236,72,153,0.05)] hover:shadow-[0_10px_24px_rgba(236,72,153,0.12)]'
                      }`}
                    >
                      {/* Section Card Top Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="inline-flex items-center gap-1 rounded-full bg-tint px-2.5 py-0.5 text-[10px] font-extrabold text-accent-text tabular-nums">
                            {totalWords} từ
                          </span>
                          <h4 className="text-base font-extrabold text-ink leading-snug group-hover:text-accent-text transition-colors line-clamp-2">
                            {topic.title}
                          </h4>
                        </div>

                        {/* '...' Button on Section Card */}
                        <div className="relative prevent-close-menu">
                          <button
                            type="button"
                            aria-label={`Tùy chọn cho ${topic.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveSectionMenu(activeSectionMenu === topic.id ? null : topic.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-tint text-ink-3 hover:text-ink transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {/* Section Card '...' Dropdown */}
                          {activeSectionMenu === topic.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 mt-1 w-44 bg-surface border border-line rounded-xl shadow-xl z-30 p-1.5 space-y-1 text-xs"
                            >
                              <button
                                onClick={() => {
                                  setActiveSectionMenu(null);
                                  setEditingTopic(topic);
                                  setNewTopicTitle(topic.title);
                                }}
                                className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-tint text-ink-2 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-sky-fg" />
                                <span>Đổi tên Section</span>
                              </button>

                              <button
                                onClick={() => {
                                  setActiveSectionMenu(null);
                                  onExportExcel?.({
                                    type: 'section',
                                    sectionId: topic.id,
                                    sectionTitle: topic.title,
                                    collectionTitle: col.title,
                                  });
                                }}
                                disabled={isExportingExcel}
                                aria-busy={isExportingExcel}
                                aria-label={`Xuất Excel Section ${topic.title}`}
                                title="Xuất Excel Section này"
                                className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-ok-bg text-ink-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <Download className="w-3.5 h-3.5 text-ok-text" />
                                <span>Xuất Excel</span>
                              </button>

                              <button
                                onClick={() => {
                                  setActiveSectionMenu(null);
                                  setDeleteConfirm({ kind: 'topic', id: topic.id, title: topic.title });
                                }}
                                className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-bg text-rose-fg cursor-pointer border-t border-rose-fg/30"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Xóa Section</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Progress Stat */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-ok-text tabular-nums">
                          <span>{studiedCount}/{totalWords} đã học</span>
                          <span className="text-ink-2 text-[11px] font-semibold">{studiedProgress}%</span>
                        </div>

                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full bg-ok-bg"
                          role="progressbar"
                          aria-label={`Tiến độ học ${topic.title}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={studiedProgress}
                        >
                          <div
                            className="h-full rounded-full bg-ok-dot transition-[width] duration-300"
                            style={{ width: `${studiedProgress}%` }}
                          />
                        </div>
                      </div>

                      {/* Bottom Action Bar */}
                      <div className="flex items-center gap-2 pt-2">
                        
                        {/* NÚT "Quản Lý..." DROPDOWN */}
                        <div className="relative prevent-close-menu">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveManageDropdown(
                                activeManageDropdown === topic.id ? null : topic.id
                              );
                            }}
                            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-tint hover:bg-tint-2 text-accent-text border border-line text-xs font-bold transition-all cursor-pointer"
                          >
                            <List className="w-3.5 h-3.5 text-accent-text" />
                            <span>Quản lý...</span>
                            <ChevronDown className="w-3 h-3 text-accent-text" />
                          </button>

                          {/* Dropdown menu */}
                          {activeManageDropdown === topic.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute left-0 top-11 w-48 bg-surface border border-line rounded-2xl shadow-xl z-40 p-1.5 space-y-1 text-xs"
                            >
                              <button
                                onClick={() => {
                                  setActiveManageDropdown(null);
                                  if (onOpenAddModalWithTopic) onOpenAddModalWithTopic(topic.id);
                                }}
                                className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-tint text-ink-2 font-semibold cursor-pointer transition-colors"
                              >
                                <Plus className="w-4 h-4 text-ok-text" />
                                <span>Thêm từ</span>
                              </button>

                              <button
                                onClick={() => {
                                  setActiveManageDropdown(null);
                                  if (onOpenExcelModalWithTopic) onOpenExcelModalWithTopic(topic.id);
                                }}
                                className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-tint text-ink-2 font-semibold cursor-pointer transition-colors"
                              >
                                <Upload className="w-4 h-4 text-accent-text" />
                                <span>Import</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveManageDropdown(null);
                                  setModalSearch(globalSearch.trim());
                                  setModalStatusFilter('all');
                                  setViewWordsTopic(topic);
                                }}
                                className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-tint text-ink-2 font-semibold cursor-pointer transition-colors border-t border-line"
                              >
                                <BookOpen className="w-4 h-4 text-violet-fg" />
                                <span>Xem danh sách từ</span>
                              </button>

                              <button
                                onClick={() => {
                                  setActiveManageDropdown(null);
                                  onSelectTopicForSynonyms(topic.id);
                                }}
                                className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-violet-bg text-violet-fg font-semibold cursor-pointer transition-colors border-t border-line"
                              >
                                <GitCompareArrows className="w-4 h-4 text-violet-fg" />
                                <span>Luyện từ đồng nghĩa</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* NÚT "Vào học" */}
                        <button
                          type="button"
                          onClick={() => {
                            setHighlightedTopicId(null);
                            onSelectTopicForFlashcard(topic.id);
                          }}
                          className={`flex-1 inline-flex min-h-9 items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-accent hover:opacity-95 active:scale-[0.97] text-on-accent font-extrabold text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                            highlightedTopicId === topic.id
                              ? 'ring-4 ring-accent/40 shadow-lg animate-pulse'
                              : 'shadow-2xs'
                          }`}
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          <span>Vào học</span>
                        </button>

                      </div>

                    </div>
                  );
                })}

                {/* "+ Thêm học phần" Card */}
                <button
                  type="button"
                  onClick={() => onOpenSectionModal(col.id)}
                  className="min-h-[168px] border-2 border-dashed border-line hover:border-accent rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-2 bg-canvas-2/40 hover:bg-tint/70 transition-all active:scale-[0.98] cursor-pointer group"
                >
                  <div className="w-10 h-10 rounded-full bg-tint text-accent-text group-hover:bg-accent group-hover:text-on-accent flex items-center justify-center transition-all">
                    <Plus className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-ink-2 group-hover:text-ink">
                    Thêm học phần
                  </span>
                </button>

              </div>}
            </section>
          );
        })}

        {/* Fallback for Unassigned Topics if any */}
        {(collectionGroupMap.get('unassigned') || []).length > 0 && (
          <div className="space-y-4 pt-4 border-t border-line">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-ink">Chủ Đề Chưa Phân Loại</h3>
              <span className="text-xs text-ink-2">
                {(collectionGroupMap.get('unassigned') || []).length} học phần
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {(collectionGroupMap.get('unassigned') || []).map((topic) => {
                const topicVocabs = vocabularies.filter((v) => v.topic_id === topic.id);

                return (
                  <div
                    key={topic.id}
                    className="bg-surface border border-line rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-2.5 py-0.5 rounded-md bg-tint text-ink-2 text-[10px] font-bold">
                          Unassigned
                        </span>
                        <h4 className="text-base font-bold text-ink mt-2">{topic.title}</h4>
                        <p className="text-xs text-ok-text font-bold mt-1">{topicVocabs.length} từ</p>
                      </div>

                      {/* '...' Button on Unassigned Section Card */}
                      <div className="relative prevent-close-menu">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveSectionMenu(activeSectionMenu === topic.id ? null : topic.id);
                          }}
                          className="p-1 rounded-lg hover:bg-tint text-ink-3 hover:text-ink-2 transition-colors cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {activeSectionMenu === topic.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 mt-1 w-44 bg-surface border border-line rounded-xl shadow-xl z-30 p-1.5 space-y-1 text-xs"
                          >
                            <button
                              onClick={() => {
                                setActiveSectionMenu(null);
                                setEditingTopic(topic);
                                setNewTopicTitle(topic.title);
                              }}
                              className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-tint text-ink-2 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-sky-fg" />
                              <span>Đổi tên Section</span>
                            </button>

                            <button
                              onClick={() => {
                                setActiveSectionMenu(null);
                                onExportExcel?.({
                                  type: 'section',
                                  sectionId: topic.id,
                                  sectionTitle: topic.title,
                                });
                              }}
                              disabled={isExportingExcel}
                              aria-busy={isExportingExcel}
                              aria-label={`Xuất Excel Section ${topic.title}`}
                              title="Xuất Excel Section này"
                              className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-ok-bg text-ink-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <Download className="w-3.5 h-3.5 text-ok-text" />
                              <span>Xuất Excel</span>
                            </button>

                            <button
                              onClick={async () => {
                                setActiveSectionMenu(null);
                                if (confirm(`Bạn có chắc chắn muốn xóa học phần "${topic.title}"?`)) {
                                  await onDeleteTopic(topic.id);
                                }
                              }}
                              className="w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-bg text-rose-fg cursor-pointer border-t border-rose-fg/30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Xóa Section</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setViewWordsTopic(topic)}
                        className="px-3 py-2 rounded-xl bg-tint text-accent-text border border-line text-xs font-bold cursor-pointer"
                      >
                        Danh sách từ
                      </button>
                      <button
                        onClick={() => onSelectTopicForFlashcard(topic.id)}
                        className="flex-1 py-2 rounded-xl bg-accent text-on-accent font-bold text-xs cursor-pointer"
                      >
                        Vào học
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* MODAL: Xem danh sách từ của Học Phần */}
      {viewWordsTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-fadeIn"
          onClick={() => setViewWordsTopic(null)}
        >
          <div
            className="toeic-modal-panel relative w-full max-w-4xl max-h-[90dvh] bg-surface border border-line rounded-[20px] sm:rounded-[32px] shadow-2xl overflow-hidden flex flex-col p-4 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="view-words-modal-title"
          >
            
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-line">
              <div>
                <h3 id="view-words-modal-title" className="text-xl font-extrabold text-ink flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-accent-text" />
                  <span>{viewWordsTopic.title}</span>
                </h3>
                <p className="text-xs text-ink-2 mt-0.5">
                  Danh sách từ vựng chi tiết trong học phần này
                </p>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={() => {
                    const tid = viewWordsTopic.id;
                    setViewWordsTopic(null);
                    if (onOpenAddModalWithTopic) onOpenAddModalWithTopic(tid);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent text-on-accent font-bold text-xs shadow-2xs transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm Từ Vựng</span>
                </button>

                <button
                  onClick={() => setViewWordsTopic(null)}
                  aria-label="Đóng"
                  className="p-2.5 sm:p-2 rounded-full bg-tint hover:bg-tint-2 text-ink-2 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Search + Status Filter Pills */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Tìm từ vựng trong học phần này..."
                  value={modalSearch}
                  onChange={(e) => setModalSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-canvas-2 border border-line rounded-xl text-base sm:text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" aria-label="Lọc theo trạng thái">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'new', label: 'Mới' },
                    { id: 'learning', label: 'Đang ôn' },
                    { id: 'mastered', label: 'Đã thuộc' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    aria-pressed={modalStatusFilter === pill.id}
                    onClick={() => setModalStatusFilter(pill.id)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                      modalStatusFilter === pill.id
                        ? 'border-accent bg-accent text-on-accent'
                        : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Modal Words List (Mobile cards + Desktop table) */}
            <div className="flex-1 overflow-y-auto border border-line rounded-2xl bg-canvas-2/30">
              {(() => {
                const topicWords = vocabularies.filter(
                  (v) =>
                    v.topic_id === viewWordsTopic.id &&
                    (modalStatusFilter === 'all' || (v.status ?? 'new') === modalStatusFilter) &&
                    (v.word.toLowerCase().includes(modalSearch.toLowerCase()) ||
                      v.meaning.toLowerCase().includes(modalSearch.toLowerCase())),
                );

                if (topicWords.length === 0) {
                  return (
                    <div className="p-12 text-center text-ink-2 text-xs space-y-2">
                      <p className="font-bold">Không có từ vựng nào phù hợp.</p>
                      {(modalSearch || modalStatusFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalSearch('');
                            setModalStatusFilter('all');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-extrabold text-accent-text hover:bg-tint cursor-pointer"
                        >
                          Xóa bộ lọc
                        </button>
                      )}
                    </div>
                  );
                }

                const cycleStatus = (item: Vocabulary) => {
                  const nextStatus =
                    item.status === 'mastered'
                      ? 'learning'
                      : item.status === 'learning'
                        ? 'new'
                        : 'mastered';
                  onUpdateStatus(item.id, nextStatus);
                };

                const statusBadgeClass = (status?: LearningStatus) =>
                  status === 'mastered'
                    ? 'bg-ok-bg text-ok-text border border-ok-text/30'
                    : status === 'learning'
                      ? 'bg-no-bg text-no-text border border-no-text/30'
                      : 'bg-tint text-ink-2 border border-line';

                const statusLabel = (status?: LearningStatus) =>
                  status === 'mastered' ? 'Đã thuộc' : status === 'learning' ? 'Đang ôn' : 'Mới';

                return (
                  <>
                    {/* Mobile Card View */}
                    <div className="divide-y divide-line md:hidden">
                      {topicWords.map((item) => (
                        <div key={`m-${item.id}`} className="p-4 space-y-2 bg-surface/60">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-black text-accent-text">{item.word}</span>
                                <span className="uppercase px-1.5 py-0.5 rounded bg-tint text-accent-text text-[10px] font-extrabold">
                                  {item.part_of_speech}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleSpeak(item.word, 'en-US')}
                                  aria-label={`Phát âm ${item.word}`}
                                  className="p-1 hover:bg-tint rounded-full text-accent-text cursor-pointer"
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              {(item.phonetic_uk || item.phonetic_us) && (
                                <p className="text-[10px] font-mono text-ink-2 mt-0.5">
                                  {[item.phonetic_uk && `UK ${item.phonetic_uk}`, item.phonetic_us && `US ${item.phonetic_us}`]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => cycleStatus(item)}
                              className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${statusBadgeClass(item.status)}`}
                            >
                              {statusLabel(item.status)}
                            </button>
                          </div>
                          <p className="text-xs font-bold text-ink">{item.meaning}</p>
                          {item.example && (
                            <p className="text-[11px] italic text-ink-2">&ldquo;{item.example}&rdquo;</p>
                          )}
                          <div className="flex items-center justify-end gap-1 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingVocabulary(item)}
                              aria-label={`Chỉnh sửa từ ${item.word}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-tint text-accent-text text-[11px] font-bold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" /> Sửa
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (confirm(`Xóa từ "${item.word}"?`)) {
                                  await onDeleteVocabulary(item.id);
                                }
                              }}
                              aria-label={`Xóa từ ${item.word}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-bg text-rose-fg text-[11px] font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" /> Xóa
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table View */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs min-w-[760px]">
                        <thead className="sticky top-0 bg-tint text-ink-2 font-bold text-[11px] uppercase tracking-wider border-b border-line">
                          <tr>
                            <th className="py-3 px-4">Từ Vựng / IPA</th>
                            <th className="py-3 px-4">Loại Từ</th>
                            <th className="py-3 px-4">Nghĩa</th>
                            <th className="py-3 px-4">Ví Dụ &amp; Dịch</th>
                            <th className="py-3 px-4 text-center">Trạng Thái</th>
                            <th className="py-3 px-4 text-center">Hành Động</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {topicWords.map((item) => (
                            <tr key={item.id} className="hover:bg-surface transition-colors">
                              <td className="py-3.5 px-4 font-bold text-ink">
                                <div className="flex items-center gap-2">
                                  <span className="text-accent-text text-sm font-extrabold">{item.word}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleSpeak(item.word, 'en-US')}
                                    aria-label={`Phát âm ${item.word}`}
                                    className="p-1 hover:bg-tint rounded-full text-accent-text cursor-pointer"
                                  >
                                    <Volume2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <div className="text-[10px] text-ink-2 font-mono space-x-2 mt-0.5">
                                  {item.phonetic_uk && <span>UK: {item.phonetic_uk}</span>}
                                  {item.phonetic_us && <span>US: {item.phonetic_us}</span>}
                                </div>
                              </td>

                              <td className="py-3.5 px-4">
                                <span className="uppercase px-2 py-0.5 rounded bg-tint text-accent-text text-[10px] font-extrabold">
                                  {item.part_of_speech}
                                </span>
                              </td>

                              <td className="py-3.5 px-4 font-bold text-ink">{item.meaning}</td>

                              <td className="py-3.5 px-4 text-ink-2 text-[11px] space-y-0.5">
                                {item.example && <p className="italic text-ink-2">&ldquo;{item.example}&rdquo;</p>}
                                {item.example_translation && (
                                  <p className="text-ink-3 text-[10px]">{item.example_translation}</p>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-center">
                                <button
                                  type="button"
                                  onClick={() => cycleStatus(item)}
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition hover:opacity-90 ${statusBadgeClass(item.status)}`}
                                >
                                  {statusLabel(item.status)}
                                </button>
                              </td>

                              <td className="py-3.5 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingVocabulary(item)}
                                    aria-label={`Chỉnh sửa từ ${item.word}`}
                                    title="Chỉnh sửa từ vựng"
                                    className="p-2 sm:p-1.5 hover:bg-tint rounded-lg text-accent-text cursor-pointer transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (confirm(`Xóa từ "${item.word}"?`)) {
                                        await onDeleteVocabulary(item.id);
                                      }
                                    }}
                                    aria-label={`Xóa từ ${item.word}`}
                                    title="Xóa từ vựng"
                                    className="p-2 sm:p-1.5 hover:bg-rose-bg rounded-lg text-rose-fg cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="flex justify-end pt-2 border-t border-line">
              <button
                onClick={() => setViewWordsTopic(null)}
                className="px-5 py-2 rounded-xl bg-tint text-ink-2 text-xs font-bold hover:bg-tint-2 cursor-pointer"
              >
                Đóng
              </button>
            </div>

          </div>
        </div>
      )}

      {editingVocabulary && (
        <AddVocabModal
          key={`manager-edit-vocabulary-${editingVocabulary.id}`}
          isOpen={true}
          onClose={() => setEditingVocabulary(null)}
          topics={topics}
          defaultTopicId={editingVocabulary.topic_id}
          mode="edit"
          editVocabulary={editingVocabulary}
          onEditVocabulary={onEditVocabulary}
        />
      )}

      {/* MODAL: Đổi Tên Bộ Từ Vựng (Collection) */}
      {editingCollection && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs animate-fadeIn"
          onClick={() => setEditingCollection(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveRenameCollection();
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-surface border border-line rounded-[20px] sm:rounded-[28px] p-4 sm:p-6 space-y-4 text-xs shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-collection-modal-title"
          >
            <div className="flex items-center justify-between pb-2 border-b border-line">
              <h3 id="rename-collection-modal-title" className="text-base font-extrabold text-ink flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-accent-text" />
                <span>Đổi Tên Bộ Từ Vựng</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingCollection(null)}
                aria-label="Đóng"
                className="p-2 sm:p-1.5 rounded-full hover:bg-tint text-ink-3 hover:text-ink-2 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <label className="block font-bold text-ink-2">Tên mới bộ từ vựng</label>
              <input
                type="text"
                autoFocus
                value={newCollectionTitle}
                onChange={(e) => setNewCollectionTitle(e.target.value)}
                placeholder="Nhập tên bộ từ vựng..."
                className="w-full p-3 bg-canvas-2 border border-line rounded-xl font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setEditingCollection(null)}
                className="px-4 py-2.5 bg-tint text-ink-2 rounded-xl font-bold cursor-pointer hover:bg-tint-2 transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-accent text-on-accent font-extrabold rounded-xl shadow-2xs hover:opacity-95 transition-all cursor-pointer"
              >
                Lưu Thay Đổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Đổi Tên Học Phần (Section) */}
      {editingTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs animate-fadeIn"
          onClick={() => setEditingTopic(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveRenameTopic();
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-surface border border-line rounded-[20px] sm:rounded-[28px] p-4 sm:p-6 space-y-4 text-xs shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-topic-modal-title"
          >
            <div className="flex items-center justify-between pb-2 border-b border-line">
              <h3 id="rename-topic-modal-title" className="text-base font-extrabold text-ink flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-accent-text" />
                <span>Đổi Tên Học Phần (Section)</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingTopic(null)}
                aria-label="Đóng"
                className="p-2 sm:p-1.5 rounded-full hover:bg-tint text-ink-3 hover:text-ink-2 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <label className="block font-bold text-ink-2">Tên mới học phần</label>
              <input
                type="text"
                autoFocus
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
                placeholder="Nhập tên học phần..."
                className="w-full p-3 bg-canvas-2 border border-line rounded-xl font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setEditingTopic(null)}
                className="px-4 py-2.5 bg-tint text-ink-2 rounded-xl font-bold cursor-pointer hover:bg-tint-2 transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-accent text-on-accent font-extrabold rounded-xl shadow-2xs hover:opacity-95 transition-all cursor-pointer"
              >
                Lưu Thay Đổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Xác nhận Xóa Collection / Section */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
          onClick={() => {
            if (!isDeleting) setDeleteConfirm(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận xóa"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-rose-fg/30 bg-surface p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-bg text-rose-fg">
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-ink">
                    {deleteConfirm.kind === 'collection' ? 'Xóa bộ từ vựng?' : 'Xóa học phần?'}
                  </h3>
                  <p className="text-xs font-medium text-ink-2 truncate max-w-[260px]">
                    {deleteConfirm.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteConfirm(null)}
                aria-label="Đóng"
                className="p-1.5 rounded-lg text-ink-3 hover:bg-tint hover:text-ink-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm leading-6 text-ink-2">
              {deleteConfirm.kind === 'collection'
                ? `Bạn có chắc chắn muốn xóa bộ từ vựng "${deleteConfirm.title}" cùng toàn bộ học phần và từ vựng bên trong?`
                : `Bạn có chắc chắn muốn xóa học phần "${deleteConfirm.title}" cùng toàn bộ từ vựng bên trong?`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteConfirm(null)}
                className="min-h-10 rounded-xl border border-line px-4 text-xs font-bold text-ink-2 hover:bg-canvas-2 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={async () => {
                  setIsDeleting(true);
                  try {
                    if (deleteConfirm.kind === 'collection') {
                      await onDeleteCollection(deleteConfirm.id);
                    } else {
                      await onDeleteTopic(deleteConfirm.id);
                    }
                    setDeleteConfirm(null);
                  } finally {
                    setIsDeleting(false);
                  }
                }}
                className="min-h-10 rounded-xl bg-rose-fg px-4 text-xs font-extrabold text-on-accent shadow-sm hover:bg-rose-fg/90 disabled:opacity-60 cursor-pointer"
              >
                {isDeleting ? 'Đang xóa…' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {contributingCollection && (
        <GameContributionModal
          collectionId={contributingCollection.id}
          collectionTitle={contributingCollection.title}
          onClose={() => setContributingCollection(null)}
        />
      )}

    </div>
  );
};
