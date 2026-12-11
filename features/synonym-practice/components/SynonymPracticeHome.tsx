'use client';

/*
 * Quick-filter topic chips ported from Lucian UX/UI Prompt (#019 Interest chips).
 * Copyright (c) Lucian Labs — MIT License (https://lucianlabs.dev/uxui-prompt)
 */
import './lucian-synonym.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStudyTime } from '@/features/gamification/hooks/useStudyTime';
import { useLearningRollout } from '@/features/gamification/components/LearningRollout';
import { LearningSessionOutcome } from '@/features/gamification/components/LearningSessionOutcome';
import { useSynonymReceiptProgress } from '../hooks/useSynonymReceiptProgress';
import gsap from 'gsap';
import { AlertCircle, BookOpen, Brain, CheckCircle2, Filter, GitCompareArrows, Keyboard, Layers, ListChecks, Play, Plus, SlidersHorizontal, Sparkles } from 'lucide-react';
import { Pip } from '@/components/mascot/Pip';
import type { Collection, Topic, Vocabulary } from '../../../lib/types';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type { MatchingQuestion, MultipleChoiceQuestion, SelectAllQuestion, SynonymPracticeFilters, SynonymPracticeItem, SynonymPracticeMode, SynonymPracticeResult, SynonymQuestionCount } from '../types';
import { buildMatchingQuestion, buildMultipleChoiceQuestions, buildSelectAllQuestions, getEligibleCountByMode, getEligibleSynonymItems, getFilteredSynonymItems, mapVocabularyToSynonymItems } from '../services/synonymPracticeService';
import { planSessionTargets, recordCompletedTargets, scopeKey, type SessionCoverage } from '../services/sessionProgression';
import { useToast } from '../../../contexts/ToastContext';
import { SynonymEmptyState } from './SynonymEmptyState';
import { SynonymPracticeResults } from './SynonymPracticeResults';
import { SynonymPracticeSetup } from './SynonymPracticeSetup';
import { MatchingSession } from './sessions/MatchingSession';
import { MultipleChoiceSession } from './sessions/MultipleChoiceSession';
import { SelectAllSynonymsSession } from './sessions/SelectAllSynonymsSession';
import { TypingSynonymsSession } from './sessions/TypingSynonymsSession';

interface SynonymPracticeProps {
  vocabularies: Vocabulary[];
  topics: Topic[];
  collections: Collection[];
  selectedTopicId?: string;
  onOpenEditVocabulary: (vocabulary: Vocabulary) => void;
  onOpenVocabularyManager: () => void;
}

type View = 'home' | 'setup' | 'session' | 'results';

interface SessionData {
  mode: SynonymPracticeMode;
  items: SynonymPracticeItem[];
  multipleChoice?: MultipleChoiceQuestion[];
  matching?: MatchingQuestion;
  selectAll?: SelectAllQuestion[];
  // Only normal sessions carry coverage. Snapshot the start context and actual targets.
  coverage?: { scope: string; cycle: number; orderIds: string[]; eligibleIds: string[]; targetIds: string[] };
}

const emptyCoverage: SessionCoverage = { cycle: 0, seenIds: [], orderIds: [] };

const modes: Array<{
  id: SynonymPracticeMode;
  title: string;
  description: string;
  icon: typeof Brain;
  tone: 'rose' | 'indigo' | 'amber';
  iconClass: string;
  badgeClass: string;
}> = [
  { id: 'multiple-choice', title: 'Chọn đáp án', description: 'Tìm một synonym đúng trong bốn lựa chọn thật.', icon: ListChecks, tone: 'rose', iconClass: 'bg-tint text-accent-text', badgeClass: 'border-ok-text/30 bg-ok-bg text-ok-text' },
  { id: 'matching', title: 'Nối cặp', description: 'Ghép từ gốc với synonym tương ứng để luyện phản xạ.', icon: GitCompareArrows, tone: 'rose', iconClass: 'bg-tint text-accent-text', badgeClass: 'border-ok-text/30 bg-ok-bg text-ok-text' },
  { id: 'select-all', title: 'Chọn tất cả', description: 'Chọn đủ và chỉ chọn các synonym đúng.', icon: CheckCircle2, tone: 'indigo', iconClass: 'bg-sky-bg text-sky-fg', badgeClass: 'border-sky-fg/30 bg-sky-bg text-sky-fg' },
  { id: 'typing', title: 'Gõ đáp án', description: 'Tự nhớ và gõ một synonym bạn biết.', icon: Keyboard, tone: 'amber', iconClass: 'bg-no-bg text-no-text', badgeClass: 'border-no-text/30 bg-no-bg text-no-text' },
];

export function SynonymPractice({ vocabularies, topics, collections, selectedTopicId = 'all', onOpenEditVocabulary, onOpenVocabularyManager }: SynonymPracticeProps) {
  const { showToast } = useToast();
  const prefersReducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const items = useMemo(() => mapVocabularyToSynonymItems(vocabularies, topics, collections), [collections, topics, vocabularies]);
  const initialTopicId = selectedTopicId !== 'all' && topics.some((topic) => topic.id === selectedTopicId) ? selectedTopicId : 'all';
  const [view, setView] = useState<View>('home');
  const [mode, setMode] = useState<SynonymPracticeMode>('multiple-choice');
  const [filters, setFilters] = useState<SynonymPracticeFilters>({ collectionId: 'all', topicId: initialTopicId });
  const [questionCount, setQuestionCount] = useState<SynonymQuestionCount>(10);
  const [result, setResult] = useState<SynonymPracticeResult | null>(null);
  const rollout = useLearningRollout();
  const ownedResult = view === 'results' && rollout.enabled && result?.activityOwnerId === rollout.ownerId;
  const receiptProgress = useSynonymReceiptProgress(rollout.ownerId, ownedResult ? result?.activityKeys ?? [] : [], ownedResult);
  const [sessionKey, setSessionKey] = useState(0);
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  useStudyTime('synonym', view === 'session' ? sessionData?.items[0]?.vocabularyId ?? null : null, 'vocabulary');
  const [coverageByScope, setCoverageByScope] = useState<Record<string, SessionCoverage>>({});
  const [showAllMissing, setShowAllMissing] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion || !rootRef.current) return;

    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { ease: motionTokens.ease.standard } });
      timeline
        .fromTo('.synonym-hero', { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: motionTokens.duration.normal, clearProps: 'transform,opacity,visibility' })
        .fromTo('.synonym-stat', { y: 8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: motionTokens.duration.fast, stagger: 0.05, clearProps: 'transform,opacity,visibility' }, '-=0.12')
        .fromTo('.synonym-filter, .synonym-mode-card, .synonym-missing', { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: motionTokens.duration.fast, stagger: 0.05, clearProps: 'transform,opacity,visibility' }, '-=0.08');
    }, rootRef);

    return () => context.revert();
  }, [prefersReducedMotion, view]);

  // Reconcile source edits before rendering; captured sessions/results stay intact.
  const validCollectionId = filters.collectionId === 'all' || collections.some(collection => collection.id === filters.collectionId)
    ? filters.collectionId : 'all';
  const validTopicId = filters.topicId === 'all' || topics.some(topic => topic.id === filters.topicId
    && (validCollectionId === 'all' || topic.collection_id === validCollectionId)) ? filters.topicId : 'all';
  if (validCollectionId !== filters.collectionId || validTopicId !== filters.topicId) {
    setFilters({ collectionId: validCollectionId, topicId: validTopicId });
  }

  const filteredItems = useMemo(() => getFilteredSynonymItems(items, filters.collectionId, filters.topicId), [filters.collectionId, filters.topicId, items]);
  const eligibleCounts = useMemo(() => Object.fromEntries(
    modes.map(({ id }) => [id, getEligibleCountByMode(id, filteredItems)]),
  ) as Record<SynonymPracticeMode, number>, [filteredItems]);
  const eligibleItems = useMemo(() => getEligibleSynonymItems(mode, filteredItems), [mode, filteredItems]);
  const collectionItems = getFilteredSynonymItems(items, filters.collectionId, 'all');
  const matchingTopics = topics.filter((topic) => filters.collectionId === 'all' || topic.collection_id === filters.collectionId);
  const matchingTopicIds = useMemo(() => new Set(matchingTopics.map((topic) => topic.id)), [matchingTopics]);
  const missingSynonyms = vocabularies.filter((vocabulary) => {
    if (items.some((item) => item.vocabularyId === vocabulary.id)) return false;
    if (filters.topicId !== 'all') return vocabulary.topic_id === filters.topicId;
    if (filters.collectionId !== 'all') return matchingTopicIds.has(vocabulary.topic_id);
    return true;
  });
  const sectionsWithSynonyms = new Set(items.map((item) => item.topicId).filter(Boolean)).size;
  const synonymCount = items.reduce((total, item) => total + item.synonyms.length, 0);

  const startSetup = (nextMode: SynonymPracticeMode) => {
    setMode(nextMode);
    setView('setup');
  };

  const openSession = (nextData: SessionData) => {
    setSessionData(nextData);
    setResult(null);
    setSessionKey((current) => current + 1);
    setView('session');
  };

  const startSession = (overrideMode?: SynonymPracticeMode) => {
    const activeMode = overrideMode ?? mode;
    if (overrideMode) setMode(overrideMode);
    const activeEligible = overrideMode ? getEligibleSynonymItems(activeMode, filteredItems) : eligibleItems;
    const scope = { mode: activeMode, ...filters };
    const key = scopeKey(scope);
    const plan = planSessionTargets(activeEligible, activeMode === 'matching' || questionCount === 'all' ? activeEligible.length : questionCount, coverageByScope[key] ?? emptyCoverage, scope);
    if (!plan.targets.length) { showToast('Chưa có vocabulary đủ điều kiện cho mode này.', 'error'); return; }
    const matching = activeMode === 'matching' ? buildMatchingQuestion(filteredItems, 8, { targets: plan.targets }) : undefined;
    if (activeMode === 'matching' && !matching) { showToast('Cần ít nhất 2 vocabulary có synonym để tạo round nối cặp.', 'error'); return; }
    const targetIds = new Set(plan.targets.map(item => item.vocabularyId));
    openSession({
      mode: activeMode,
      items: matching ? matching.pairs.map(pair => pair.item) : plan.targets,
      matching: matching ?? undefined,
      multipleChoice: activeMode === 'multiple-choice' ? buildMultipleChoiceQuestions(filteredItems, plan.targets.length, { targets: plan.targets }) : undefined,
      selectAll: activeMode === 'select-all' ? buildSelectAllQuestions(filteredItems, plan.targets.length, { targets: plan.targets }) : undefined,
      coverage: { scope: key, cycle: plan.cycle, orderIds: plan.orderIds, eligibleIds: activeEligible.map(item => item.vocabularyId),
        targetIds: matching ? matching.pairs.map(pair => pair.item.vocabularyId).filter(id => targetIds.has(id)) : [...targetIds] },
    });
  };

  const retry = useMemo<{ data?: SessionData; reason?: string }>(() => {
    if (!result) return {};
    const incorrectIds = [...new Set(result.answers.filter(answer => !answer.isCorrect).map(answer => answer.vocabularyId))];
    if (!incorrectIds.length) return {};
    const byId = new Map(filteredItems.map(item => [item.vocabularyId, item]));
    const targets = incorrectIds.flatMap(id => { const item = byId.get(id); return item ? [item] : []; });
    if (targets.length !== incorrectIds.length) return { reason: 'Không thể ôn lại: một số từ sai không còn trong bộ lọc hiện tại hoặc không còn synonym hợp lệ.' };

    const data: SessionData = { mode: result.mode, items: targets };
    if (result.mode === 'matching') {
      // Retry support is restricted to words actually shown in the preceding result.
      const previousItems = [...new Set(result.answers.map(answer => answer.vocabularyId))]
        .flatMap(id => { const item = byId.get(id); return item ? [item] : []; });
      const matching = buildMatchingQuestion(previousItems, 8, { targets });
      if (!matching || targets.some(target => !matching.pairs.some(pair => pair.item.vocabularyId === target.vocabularyId))) {
        return { reason: 'Không thể ôn lại: các từ trong kết quả trước không đủ cặp từ và synonym phân biệt.' };
      }
      data.matching = matching;
      data.items = matching.pairs.map(pair => pair.item);
    } else if (result.mode === 'multiple-choice') {
      data.multipleChoice = buildMultipleChoiceQuestions(filteredItems, targets.length, { targets });
      if (data.multipleChoice.length !== targets.length) return { reason: 'Không thể ôn lại: bộ lọc hiện tại không đủ vocabulary để tạo 4 lựa chọn cho mọi câu sai.' };
    } else if (result.mode === 'select-all') {
      data.selectAll = buildSelectAllQuestions(filteredItems, targets.length, { targets });
      if (data.selectAll.length !== targets.length) return { reason: 'Không thể ôn lại: bộ lọc hiện tại không đủ synonym và vocabulary để tạo 6–8 lựa chọn cho mọi câu sai.' };
    }
    return { data };
  }, [filteredItems, result]);

  const startNewSession = () => { setView('setup'); setResult(null); setSessionData(null); };
  const retryIncorrect = () => {
    if (retry.data) openSession(retry.data);
  };

  // Sessions/results use their captured data even if the source pool vanishes.
  if (items.length === 0 && topics.length === 0 && view === 'home') return <div ref={rootRef} className="synonym-entrance"><SynonymEmptyState onOpenVocabularyManager={onOpenVocabularyManager} /></div>;
  if (view === 'setup') return <div ref={rootRef} className="synonym-entrance"><SynonymPracticeSetup items={items} eligibleItems={eligibleItems} topics={topics} collections={collections} mode={mode} filters={filters} questionCount={questionCount} onFiltersChange={setFilters} onQuestionCountChange={setQuestionCount} onStart={() => startSession()} onBack={() => setView('home')} /></div>;
  if (view === 'results' && result) return <div ref={rootRef} className="synonym-entrance"><SynonymPracticeResults result={result} hasIncorrect={result.answers.some((answer) => !answer.isCorrect)} retryAvailable={Boolean(retry.data)} retryUnavailableReason={retry.reason} onRetryIncorrect={retryIncorrect} onNewSession={startNewSession} onHome={() => setView('home')} />
    <LearningSessionOutcome kind="synonym" reference={receiptProgress.receipts[0] ?? null} receipts={receiptProgress.receipts}
      sourcePending={receiptProgress.pending} sourceUnavailable={receiptProgress.unavailable} /></div>;
  if (view === 'session' && sessionData) {
    const onComplete = (nextResult: SynonymPracticeResult) => {
      const completed = sessionData.coverage;
      if (completed) {
        setCoverageByScope(current => ({
          ...current,
          [completed.scope]: recordCompletedTargets(current[completed.scope] ?? emptyCoverage, completed.eligibleIds,
            nextResult.answers.map(answer => answer.vocabularyId).filter(id => completed.targetIds.includes(id)), completed.cycle, completed.orderIds),
        }));
      }
      setResult(nextResult);
      setView('results');
    };
    if (sessionData.mode === 'multiple-choice' && sessionData.multipleChoice) return <div key={sessionKey} ref={rootRef} className="synonym-entrance"><MultipleChoiceSession questions={sessionData.multipleChoice} onComplete={onComplete} onExit={() => setView('home')} /></div>;
    if (sessionData.mode === 'matching' && sessionData.matching) return <div key={sessionKey} ref={rootRef} className="synonym-entrance"><MatchingSession question={sessionData.matching} onComplete={onComplete} onExit={() => setView('home')} /></div>;
    if (sessionData.mode === 'select-all' && sessionData.selectAll) return <div key={sessionKey} ref={rootRef} className="synonym-entrance"><SelectAllSynonymsSession questions={sessionData.selectAll} onComplete={onComplete} onExit={() => setView('home')} /></div>;
    return <div key={sessionKey} ref={rootRef} className="synonym-entrance"><TypingSynonymsSession items={sessionData.items} onComplete={onComplete} onExit={() => setView('home')} /></div>;
  }

  const missingSection = missingSynonyms.length > 0 ? (
    <section
      className={`synonym-missing rounded-3xl border p-5 sm:p-6 ${
        filteredItems.length === 0
          ? 'border-accent/40 bg-tint/55 shadow-[0_8px_24px_rgba(236,72,153,0.08)]'
          : 'border-dashed border-line bg-surface'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-no-bg text-no-text">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-black text-ink">Các từ chưa có synonym</h2>
            <p className="mt-0.5 text-xs font-medium text-ink-2">
              {filteredItems.length === 0
                ? 'Thêm từ đồng nghĩa cho các từ bên dưới để mở khóa ngay 4 chế độ luyện phản xạ.'
                : 'Bổ sung trực tiếp bằng modal sửa từ vựng để mở rộng kho luyện tập.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-extrabold text-accent-text tabular-nums">
            {missingSynonyms.length} từ
          </span>
          {missingSynonyms.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllMissing((v) => !v)}
              className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition hover:border-accent/40 hover:bg-canvas-2 active:scale-[0.97]"
            >
              {showAllMissing ? 'Thu gọn' : `Xem thêm (${missingSynonyms.length - 6})`}
            </button>
          )}
        </div>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {(showAllMissing ? missingSynonyms : missingSynonyms.slice(0, 6)).map((vocabulary) => (
          <div
            key={vocabulary.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 transition hover:border-accent/40"
          >
            <div className="min-w-0">
              <span className="block truncate text-sm font-extrabold text-ink">{vocabulary.word}</span>
              {vocabulary.meaning && (
                <span className="block truncate text-[11px] font-medium text-ink-2">{vocabulary.meaning}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenEditVocabulary(vocabulary)}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-tint px-2.5 py-1.5 text-xs font-extrabold text-accent-text transition hover:bg-accent hover:text-on-accent active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Thêm synonym
            </button>
          </div>
        ))}
      </div>
    </section>
  ) : null;

  return (
    <div ref={rootRef} className="ux-synonym space-y-6 pb-12">
      {/* Sakura Hero Banner with 3D Mascot */}
      <section className="synonym-hero relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-[#FFF4F8] via-[#FCE7F3]/75 to-[#FFF9FB] p-6 shadow-[0_14px_36px_rgba(236,72,153,0.10)] dark:from-[#241623] dark:via-[#2E1A2D] dark:to-[#1C121D] sm:p-7">
        <svg
          aria-hidden="true"
          viewBox="0 0 800 220"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55 dark:opacity-25"
        >
          <path
            d="M0,170 C190,115 390,210 610,140 C705,110 760,125 800,145 L800,220 L0,220 Z"
            fill="var(--tint)"
          />
          <circle cx="670" cy="48" r="52" fill="var(--accent)" fillOpacity="0.08" />
        </svg>

        <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-[11px] font-extrabold text-accent-text shadow-2xs backdrop-blur-xs">
              <GitCompareArrows className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              <span>Ôn tập từ đồng nghĩa TOEIC</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">
              Luyện <span className="text-accent-text">từ đồng nghĩa</span> phản xạ nhanh
            </h1>
            <p className="text-sm font-medium leading-relaxed text-ink-2">
              Ghi nhớ nhóm từ đồng nghĩa sát đề thi TOEIC từ chính kho từ vựng của bạn qua 4 chế độ luyện tập trực quan.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => startSetup('multiple-choice')}
                className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-accent px-5 text-xs font-extrabold text-on-accent shadow-[0_8px_20px_rgba(236,72,153,0.28)] transition hover:opacity-95 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Bắt đầu ôn tập
              </button>
              <button
                type="button"
                onClick={onOpenVocabularyManager}
                className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-line bg-surface/90 px-4 text-xs font-extrabold text-ink transition hover:border-accent/50 hover:bg-tint active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                <Layers className="h-4 w-4 text-accent-text" aria-hidden="true" />
                Quản lý synonym
              </button>
            </div>
          </div>

          <div className="hidden shrink-0 md:block">
            <Pip mood="happy" className="h-44 w-36" />
          </div>
        </div>
      </section>

      {/* 4 Compact Icon Metric Tiles */}
      <section aria-label="Thống kê kho từ đồng nghĩa" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="synonym-stat flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.05)]">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tint text-accent-text">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-ink-2">Kho từ đồng nghĩa</span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="text-xl font-black tabular-nums text-ink">{items.length}</span>
              <span className="text-[11px] font-bold text-ink-2">từ</span>
            </div>
          </div>
        </div>
        <div className="synonym-stat flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.05)]">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ok-bg text-ok-text">
            <GitCompareArrows className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-ink-2">Tổng synonym</span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="text-xl font-black tabular-nums text-accent-text">{synonymCount}</span>
              <span className="text-[11px] font-bold text-ink-2">cụm</span>
            </div>
          </div>
        </div>
        <div className="synonym-stat flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.05)]">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-bg text-sky-fg">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-ink-2">Học phần</span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="text-xl font-black tabular-nums text-ink">{sectionsWithSynonyms}</span>
              <span className="text-[11px] font-bold text-ink-2">chủ đề</span>
            </div>
          </div>
        </div>
        <div className="synonym-stat flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_16px_rgba(236,72,153,0.05)]">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-no-bg text-no-text">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[11px] font-bold text-ink-2">Cần bổ sung</span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="text-xl font-black tabular-nums text-no-text">{missingSynonyms.length}</span>
              <span className="text-[11px] font-bold text-no-text">từ</span>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Filter Card with Lucian #019 Quick Chips */}
      <section className="synonym-filter space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-[0_6px_20px_rgba(236,72,153,0.05)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-black text-ink sm:text-lg">
              <Filter className="h-4 w-4 text-accent-text" aria-hidden="true" /> Chọn chủ đề muốn ôn
            </h2>
            <p className="mt-0.5 text-xs font-medium text-ink-2">
              Lọc trước để các chế độ phía dưới tập trung đúng nhóm từ bạn cần luyện.
            </p>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-extrabold tabular-nums ${
            filteredItems.length > 0
              ? 'border-ok-text/30 bg-ok-bg text-ok-text'
              : 'border-line bg-canvas-2 text-ink-2'
          }`}>
            {filteredItems.length} từ sẵn sàng
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-extrabold text-ink">
            <span>Bộ sưu tập</span>
            <select
              aria-label="Chọn bộ sưu tập"
              value={filters.collectionId}
              onChange={(event) => setFilters({ collectionId: event.target.value, topicId: 'all' })}
              className="mt-1.5 w-full rounded-2xl border border-line bg-canvas-2 px-3.5 py-2.5 text-xs font-bold text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent"
            >
              <option value="all">Tất cả bộ sưu tập</option>
              {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.title}</option>)}
            </select>
          </label>
          <label className="block text-xs font-extrabold text-ink">
            <span>Chọn từ tất cả học phần</span>
            <select
              value={filters.topicId}
              onChange={(event) => setFilters((current) => ({ ...current, topicId: event.target.value }))}
              className="mt-1.5 w-full rounded-2xl border border-line bg-canvas-2 px-3.5 py-2.5 text-xs font-bold text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent"
            >
              <option value="all">Tất cả học phần ({collectionItems.length})</option>
              {matchingTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title} ({collectionItems.filter((item) => item.topicId === topic.id).length})</option>)}
            </select>
          </label>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Chọn học phần nhanh">
          <button
            type="button"
            aria-pressed={filters.topicId === 'all'}
            onClick={() => setFilters((current) => ({ ...current, topicId: 'all' }))}
            className={`u019-chip shrink-0 border ${
              filters.topicId === 'all'
                ? 'border-accent bg-accent text-on-accent'
                : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
            }`}
          >
            <i aria-hidden="true">
              <svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.4" /></svg>
            </i>
            Tất cả{' '}
            <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
              filters.topicId === 'all' ? 'bg-surface/20 text-on-accent' : 'bg-tint text-accent-text'
            }`}>
              {collectionItems.length}
            </span>
          </button>
          {matchingTopics.slice(0, 6).map((topic) => {
            const active = filters.topicId === topic.id;
            return (
              <button
                type="button"
                key={topic.id}
                aria-pressed={active}
                onClick={() => setFilters((current) => ({ ...current, topicId: topic.id }))}
                className={`u019-chip shrink-0 border ${
                  active
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
                }`}
              >
                <i aria-hidden="true">
                  <svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.4" /></svg>
                </i>
                {topic.title}{' '}
                <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  active ? 'bg-surface/20 text-on-accent' : 'bg-tint text-ink-2'
                }`}>
                  {collectionItems.filter((item) => item.topicId === topic.id).length}
                </span>
              </button>
            );
          })}
        </div>
        {filteredItems.length === 0 && (
          <p role="status" className="rounded-2xl border border-line bg-canvas-2 p-3.5 text-xs font-medium text-ink-2">
            Chưa có từ đồng nghĩa trong bộ lọc này. Hãy bổ sung synonym ở danh sách bên dưới hoặc chọn học phần khác.
          </p>
        )}
      </section>

      {/* Smart Priority: surface missing synonyms ABOVE disabled mode cards when pool is empty */}
      {filteredItems.length === 0 && missingSection}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-black text-ink">
            <Sparkles className="h-5 w-5 text-accent-text" aria-hidden="true" /> Chọn mode luyện tập
          </h2>
          <span className="hidden text-xs font-semibold text-ink-2 sm:inline">
            Bấm Luyện ngay hoặc tùy chỉnh câu hỏi
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {modes.map(({ id, title, description, icon: Icon, iconClass }) => {
            const canQuickStart = id === 'matching' ? eligibleCounts[id] >= 2 : eligibleCounts[id] > 0;
            return (
              <article
                key={id}
                className="synonym-mode-card group flex flex-col justify-between rounded-3xl border border-line bg-surface p-6 shadow-[0_6px_20px_rgba(236,72,153,0.05)] transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-[0_12px_28px_rgba(236,72,153,0.11)]"
              >
                <div>
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <span className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105 ${iconClass}`}>
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span
                      className={`rounded-full border px-3 py-1 text-[11px] font-extrabold ${
                        canQuickStart
                          ? 'border-ok-text/30 bg-ok-bg text-ok-text'
                          : 'border-line bg-canvas-2 text-ink-2'
                      }`}
                    >
                      {canQuickStart ? 'Có dữ liệu' : 'Chưa đủ dữ liệu'}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-ink transition group-hover:text-accent-text">{title}</h3>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-ink-2">{description}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs font-bold text-ink-3 tabular-nums">
                    <span>{eligibleCounts[id]} từ theo bộ lọc</span>
                    <span aria-hidden="true">•</span>
                    <span>{id === 'matching' ? '4–8 cặp/vòng' : `${questionCount === 'all' ? eligibleCounts[id] : Math.min(questionCount, eligibleCounts[id])} câu mặc định`}</span>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-line pt-4">
                  <button
                    type="button"
                    onClick={() => startSetup(id)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-3 text-xs font-extrabold text-ink transition hover:border-accent/50 hover:bg-tint hover:text-accent-text active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    Thiết lập {title}
                  </button>
                  <button
                    type="button"
                    disabled={!canQuickStart}
                    onClick={() => startSession(id)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-extrabold text-on-accent shadow-xs transition hover:opacity-95 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    Luyện ngay
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {filteredItems.length > 0 && missingSection}
    </div>
  );
}
