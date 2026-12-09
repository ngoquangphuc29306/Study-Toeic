'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStudyTime } from '@/features/gamification/hooks/useStudyTime';
import { useLearningRollout } from '@/features/gamification/components/LearningRollout';
import { LearningSessionOutcome } from '@/features/gamification/components/LearningSessionOutcome';
import { useSynonymReceiptProgress } from '../hooks/useSynonymReceiptProgress';
import gsap from 'gsap';
import { Brain, CheckCircle2, Filter, GitCompareArrows, Keyboard, Layers, ListChecks, Play, Sparkles } from 'lucide-react';
import type { Collection, Topic, Vocabulary } from '../../../lib/types';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type { MatchingQuestion, MultipleChoiceQuestion, SelectAllQuestion, SynonymPracticeFilters, SynonymPracticeItem, SynonymPracticeMode, SynonymPracticeResult } from '../types';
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
  { id: 'multiple-choice', title: 'Chọn đáp án', description: 'Tìm một synonym đúng trong bốn lựa chọn thật.', icon: ListChecks, tone: 'rose', iconClass: 'bg-[#FFF1F2] text-[#F472B6]', badgeClass: 'border-emerald-100 bg-emerald-50 text-emerald-700' },
  { id: 'matching', title: 'Nối cặp', description: 'Ghép từ gốc với synonym tương ứng để luyện phản xạ.', icon: GitCompareArrows, tone: 'rose', iconClass: 'bg-[#FFF1F2] text-[#F472B6]', badgeClass: 'border-emerald-100 bg-emerald-50 text-emerald-700' },
  { id: 'select-all', title: 'Chọn tất cả', description: 'Chọn đủ và chỉ chọn các synonym đúng.', icon: CheckCircle2, tone: 'indigo', iconClass: 'bg-indigo-50 text-indigo-600', badgeClass: 'border-indigo-100 bg-indigo-50 text-indigo-700' },
  { id: 'typing', title: 'Gõ đáp án', description: 'Tự nhớ và gõ một synonym bạn biết.', icon: Keyboard, tone: 'amber', iconClass: 'bg-amber-50 text-amber-600', badgeClass: 'border-amber-100 bg-amber-50 text-amber-700' },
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
  const [questionCount, setQuestionCount] = useState(10);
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
    const plan = planSessionTargets(activeEligible, activeMode === 'matching' ? activeEligible.length : questionCount, coverageByScope[key] ?? emptyCoverage, scope);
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

  return (
    <div ref={rootRef} className="space-y-6 pb-12">
      {/* 2-Column Focal Hub matching EasyTOEIC Editorial Design System */}
      <div className="synonym-hero grid grid-cols-1 gap-4 lg:grid-cols-12 sm:gap-5">
        {/* Left Primary Card */}
        <section className="lg:col-span-7 flex flex-col justify-between rounded-3xl border border-[#FBCFE8] bg-white p-6 sm:p-7 shadow-[0_10px_30px_rgba(236,72,153,0.07)]">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-1 text-[11px] font-extrabold text-[#9D174D]">
              {/* Animated SMIL Arrows — Material Line Icons / line-md (MIT, via ThinkUI MCP) */}
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                className="text-[#EC4899]"
              >
                <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
                  <path strokeDasharray="14" d="M15 7h-11.5M9 17h11.5">
                    <animate fill="freeze" attributeName="stroke-dashoffset" dur="0.4s" values="14;0" />
                  </path>
                  <path strokeDasharray="8" strokeDashoffset="8" d="M3 7l4 4M3 7l4 -4M21 17l-4 4M21 17l-4 -4">
                    <animate fill="freeze" attributeName="stroke-dashoffset" begin="0.4s" dur="0.2s" to="0" />
                  </path>
                </g>
              </svg>
              <span>Ôn tập từ đồng nghĩa TOEIC</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-[#2D1B24] sm:text-3xl">
              Luyện từ đồng nghĩa
            </h1>
            <p className="max-w-xl text-sm font-medium leading-relaxed text-[#6B5560]">
              Nhận biết, ghi nhớ và luyện phản xạ với những synonym có trong kho vocabulary thật của bạn.
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => startSetup('multiple-choice')}
              className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-5 text-xs font-extrabold text-white shadow-[0_8px_20px_rgba(236,72,153,0.28)] transition hover:from-[#DB2777] hover:to-[#EC4899] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] focus-visible:ring-offset-2"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Bắt đầu ôn tập
            </button>
            <button
              type="button"
              onClick={onOpenVocabularyManager}
              className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-[#FBCFE8] bg-[#FFF9FB] px-4 text-xs font-extrabold text-[#9D174D] transition hover:border-[#F472B6] hover:bg-[#FFF1F2] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] focus-visible:ring-offset-2"
            >
              <Layers className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
              Quản lý synonym
            </button>
          </div>
        </section>

        {/* Right High-Contrast Deep Plum Stats Card */}
        <section
          aria-label="Thống kê kho từ đồng nghĩa"
          className="lg:col-span-5 grid grid-cols-2 gap-3 rounded-3xl bg-[#2D1B24] p-5 text-white shadow-[0_14px_34px_rgba(45,27,36,0.2)] sm:p-6"
        >
          <div className="synonym-stat flex flex-col justify-between rounded-2xl bg-white/8 p-3.5">
            <span className="text-[11px] font-bold text-pink-100/75">Kho từ đồng nghĩa</span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-black tabular-nums text-white">{items.length}</span>
              <span className="text-[11px] font-bold text-pink-200/70">từ</span>
            </div>
          </div>
          <div className="synonym-stat flex flex-col justify-between rounded-2xl bg-white/8 p-3.5">
            <span className="text-[11px] font-bold text-pink-100/75">Tổng synonym</span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-black tabular-nums text-[#F472B6]">{synonymCount}</span>
              <span className="text-[11px] font-bold text-pink-200/80">cụm</span>
            </div>
          </div>
          <div className="synonym-stat flex flex-col justify-between rounded-2xl bg-white/8 p-3.5">
            <span className="text-[11px] font-bold text-pink-100/75">Học phần</span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-black tabular-nums text-white">{sectionsWithSynonyms}</span>
              <span className="text-[11px] font-bold text-pink-200/70">section</span>
            </div>
          </div>
          <div className="synonym-stat flex flex-col justify-between rounded-2xl bg-white/8 p-3.5">
            <span className="text-[11px] font-bold text-pink-100/75">Cần bổ sung</span>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-black tabular-nums text-amber-300">{missingSynonyms.length}</span>
              <span className="text-[11px] font-bold text-amber-200/80">từ</span>
            </div>
          </div>
        </section>
      </div>

      <section className="synonym-filter space-y-4 rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-[0_6px_20px_rgba(236,72,153,0.05)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-black text-[#2D1B24] sm:text-lg">
              <Filter className="h-4 w-4 text-[#EC4899]" aria-hidden="true" /> Chọn Section muốn ôn
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[#6B5560]">
              Lọc trước để các mode phía dưới tập trung đúng nhóm từ bạn cần luyện.
            </p>
          </div>
          <span className="rounded-full border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-1 text-xs font-extrabold text-[#9D174D] tabular-nums">
            {filteredItems.length} từ sẵn sàng
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-extrabold text-[#2D1B24]">
            <span>Bộ sưu tập</span>
            <select
              aria-label="Chọn bộ sưu tập"
              value={filters.collectionId}
              onChange={(event) => setFilters({ collectionId: event.target.value, topicId: 'all' })}
              className="mt-1.5 w-full rounded-2xl border border-[#FBCFE8] bg-[#FFFBFD] px-4 py-2.5 text-xs font-bold text-[#2D1B24] outline-none transition focus:border-[#EC4899] focus:ring-2 focus:ring-pink-100"
            >
              <option value="all">Tất cả bộ sưu tập</option>
              {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.title}</option>)}
            </select>
          </label>
          <label className="block text-xs font-extrabold text-[#2D1B24]">
            <span>Chọn từ tất cả học phần</span>
            <select
              value={filters.topicId}
              onChange={(event) => setFilters((current) => ({ ...current, topicId: event.target.value }))}
              className="mt-1.5 w-full rounded-2xl border border-[#FBCFE8] bg-[#FFFBFD] px-4 py-2.5 text-xs font-bold text-[#2D1B24] outline-none transition focus:border-[#EC4899] focus:ring-2 focus:ring-pink-100"
            >
              <option value="all">Tất cả học phần ({collectionItems.length})</option>
              {matchingTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title} ({collectionItems.filter((item) => item.topicId === topic.id).length})</option>)}
            </select>
          </label>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Chọn học phần nhanh">
          <button type="button" onClick={() => setFilters((current) => ({ ...current, topicId: 'all' }))} className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${filters.topicId === 'all' ? 'border-[#EC4899] bg-[#EC4899] text-white' : 'border-[#FCE7F3] bg-white text-[#493B42] hover:border-[#F9A8D4] hover:bg-[#FFF9FB]'}`}>Tất cả <span className={`ml-1 rounded-md px-1.5 py-0.5 tabular-nums ${filters.topicId === 'all' ? 'bg-white/20' : 'bg-[#FFF1F2] text-[#9D174D]'}`}>{collectionItems.length}</span></button>
          {matchingTopics.slice(0, 6).map((topic) => <button type="button" key={topic.id} onClick={() => setFilters((current) => ({ ...current, topicId: topic.id }))} className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${filters.topicId === topic.id ? 'border-[#EC4899] bg-[#EC4899] text-white' : 'border-[#FCE7F3] bg-white text-[#493B42] hover:border-[#F9A8D4] hover:bg-[#FFF9FB]'}`}>{topic.title} <span className={`ml-1 rounded-md px-1.5 py-0.5 tabular-nums ${filters.topicId === topic.id ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>{collectionItems.filter((item) => item.topicId === topic.id).length}</span></button>)}
        </div>
        {filteredItems.length === 0 && <p role="status" className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FA] p-4 text-xs text-[#6B5560]">Chưa có từ đồng nghĩa trong bộ lọc này. Hãy bổ sung synonym hoặc chọn học phần khác.</p>}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-black text-[#2D1B24]">
            <Sparkles className="h-5 w-5 text-[#EC4899]" aria-hidden="true" /> Chọn mode luyện tập
          </h2>
          <span className="hidden text-xs font-semibold text-[#7A5969] sm:inline">
            Bấm Luyện ngay hoặc tùy chỉnh câu hỏi
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {modes.map(({ id, title, description, icon: Icon, iconClass, badgeClass, tone }) => {
            const canQuickStart = id === 'matching' ? eligibleCounts[id] >= 2 : eligibleCounts[id] > 0;
            return (
              <article key={id} className="synonym-mode-card group flex flex-col justify-between rounded-3xl border border-[#FCE7F3] bg-white p-6 shadow-[0_6px_20px_rgba(236,72,153,0.05)] transition hover:-translate-y-0.5 hover:border-[#F9A8D4] hover:shadow-[0_12px_28px_rgba(236,72,153,0.11)]">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className={`rounded-2xl p-3 ${iconClass}`}><Icon className="h-6 w-6" aria-hidden="true" /></span>
                    <span className={`rounded-full border px-3 py-1 text-xs font-extrabold ${badgeClass}`}>{canQuickStart ? 'Có dữ liệu' : 'Chưa đủ dữ liệu'}</span>
                  </div>
                  <h3 className="text-base font-black text-[#2D1B24] transition group-hover:text-[#EC4899]">{title}</h3>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-[#6B5560]">{description}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs font-bold text-[#9B8591] tabular-nums">
                    <span>{eligibleCounts[id]} từ theo bộ lọc</span>
                    <span aria-hidden="true">•</span>
                    <span>{id === 'matching' ? '4–8 cặp/vòng' : `${Math.min(questionCount, eligibleCounts[id])} câu mặc định`}</span>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startSetup(id)}
                    className={`min-h-10 rounded-xl px-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${tone === 'indigo' ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white' : tone === 'amber' ? 'bg-amber-50 text-amber-800 hover:bg-amber-600 hover:text-white' : 'bg-[#FFF1F2] text-[#9D174D] hover:bg-[#EC4899] hover:text-white'}`}
                  >
                    Thiết lập {title}
                  </button>
                  <button
                    type="button"
                    disabled={!canQuickStart}
                    onClick={() => startSession(id)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-3 text-xs font-extrabold text-white shadow-xs transition hover:from-[#DB2777] hover:to-[#EC4899] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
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

      {missingSynonyms.length > 0 && (
        <section className="synonym-missing rounded-3xl border border-dashed border-[#F9A8D4] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-black text-[#2D1B24]">Các từ chưa có synonym</h2>
              <p className="mt-1 text-xs font-medium text-[#6B5560]">Bổ sung trực tiếp bằng modal sửa từ vựng để tăng kho luyện tập.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-[#FBCFE8] bg-[#FFF1F2] px-3 py-1 text-xs font-extrabold text-[#9D174D] tabular-nums">{missingSynonyms.length} từ</span>
              {missingSynonyms.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllMissing((v) => !v)}
                  className="rounded-xl border border-[#FCE7F3] bg-white px-3 py-1 text-xs font-bold text-[#493B42] hover:bg-[#FFF9FA]"
                >
                  {showAllMissing ? 'Thu gọn' : `Xem thêm (${missingSynonyms.length - 6})`}
                </button>
              )}
            </div>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(showAllMissing ? missingSynonyms : missingSynonyms.slice(0, 6)).map((vocabulary) => (
              <div key={vocabulary.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#FCE7F3] bg-[#FFFBFD] px-3.5 py-2.5">
                <span className="min-w-0 truncate text-sm font-bold text-[#2D1B24]">{vocabulary.word}</span>
                <button type="button" onClick={() => onOpenEditVocabulary(vocabulary)} className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-extrabold text-[#EC4899] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]">Thêm synonym</button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
