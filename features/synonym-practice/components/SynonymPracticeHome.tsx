'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  const [sessionKey, setSessionKey] = useState(0);
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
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
  if (view === 'results' && result) return <div ref={rootRef} className="synonym-entrance"><SynonymPracticeResults result={result} hasIncorrect={result.answers.some((answer) => !answer.isCorrect)} retryAvailable={Boolean(retry.data)} retryUnavailableReason={retry.reason} onRetryIncorrect={retryIncorrect} onNewSession={startNewSession} onHome={() => setView('home')} /></div>;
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
    <div ref={rootRef} className="space-y-8 pb-12">
      <section className="synonym-hero relative overflow-hidden rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-md sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-pink-200 to-rose-100 opacity-60 blur-3xl" aria-hidden="true" />
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FCE7F3] bg-[#FFF1F2] px-3 py-1 text-xs font-bold text-[#F472B6]"><GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" /> Ôn tập từ đồng nghĩa TOEIC</div>
            <h1 className="text-2xl font-black tracking-tight text-[#4A4544] sm:text-3xl">Luyện từ đồng nghĩa</h1>
            <p className="max-w-xl text-sm leading-relaxed text-[#77716F]">Nhận biết, ghi nhớ và luyện phản xạ với những synonym có trong kho vocabulary thật của bạn.</p>
          </div>
          <div className="flex w-full shrink-0 flex-col gap-2.5 sm:flex-row md:w-auto md:flex-col lg:flex-row">
            <button type="button" onClick={() => startSetup('multiple-choice')} className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#F472B6] to-[#ED4F8E] px-5 py-3 text-xs font-extrabold text-white shadow-md shadow-pink-200 transition hover:opacity-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] focus-visible:ring-offset-2"><Play className="h-4 w-4 fill-current" aria-hidden="true" /> Bắt đầu ôn tập</button>
            <button type="button" onClick={onOpenVocabularyManager} className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-[#FCE7F3] bg-white px-4 py-3 text-xs font-extrabold text-[#5C635D] shadow-sm transition hover:bg-[#FFF9FA] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] focus-visible:ring-offset-2"><Layers className="h-4 w-4 text-[#F472B6]" aria-hidden="true" /> Quản lý synonym</button>
          </div>
        </div>
        <div className="relative z-10 mt-8 grid grid-cols-2 gap-3 border-t border-[#FCE7F3] pt-6 sm:grid-cols-4 sm:gap-4">
          <div className="synonym-stat rounded-2xl border border-[#FCE7F3] bg-[#FFF9FA] p-3.5"><span className="mb-1 block text-[11px] font-bold text-[#77716F]">Kho từ đồng nghĩa</span><span className="text-2xl font-black text-[#4A4544]">{items.length}</span><span className="ml-1.5 text-[11px] font-bold text-[#A39A98]">từ</span></div>
          <div className="synonym-stat rounded-2xl border border-[#FCE7F3] bg-[#FFF9FA] p-3.5"><span className="mb-1 block text-[11px] font-bold text-[#77716F]">Tổng synonym</span><span className="text-2xl font-black text-[#F472B6]">{synonymCount}</span><span className="ml-1.5 text-[11px] font-bold text-[#D95476]">cụm</span></div>
          <div className="synonym-stat rounded-2xl border border-[#FCE7F3] bg-[#FFF9FA] p-3.5"><span className="mb-1 block text-[11px] font-bold text-[#77716F]">Học phần</span><span className="text-2xl font-black text-[#4A4544]">{sectionsWithSynonyms}</span><span className="ml-1.5 text-[11px] font-bold text-[#A39A98]">section</span></div>
          <div className="synonym-stat rounded-2xl border border-[#FCE7F3] bg-[#FFF9FA] p-3.5"><span className="mb-1 block text-[11px] font-bold text-[#77716F]">Cần bổ sung</span><span className="text-2xl font-black text-[#D95476]">{missingSynonyms.length}</span><span className="ml-1.5 text-[11px] font-bold text-[#D95476]">từ</span></div>
        </div>
      </section>

      <section className="synonym-filter space-y-4 rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#4A4544] sm:text-lg">
              <Filter className="h-4 w-4 text-[#F472B6]" aria-hidden="true" /> Chọn Section muốn ôn
            </h2>
            <p className="mt-0.5 text-xs text-[#77716F]">Lọc trước để các mode phía dưới tập trung đúng nhóm từ bạn cần luyện.</p>
          </div>
          <span className="rounded-full bg-pink-50 px-3 py-1 text-xs font-extrabold text-pink-700 tabular-nums">
            {filteredItems.length} từ sẵn sàng
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-extrabold text-[#4A4544]">
            <span>Bộ sưu tập</span>
            <select
              aria-label="Chọn bộ sưu tập"
              value={filters.collectionId}
              onChange={(event) => setFilters({ collectionId: event.target.value, topicId: 'all' })}
              className="mt-1.5 w-full rounded-2xl border-2 border-[#FCE7F3] bg-white px-4 py-2.5 text-xs font-bold text-[#4A4544] outline-none transition focus:border-[#F472B6] focus:ring-2 focus:ring-pink-100"
            >
              <option value="all">Tất cả bộ sưu tập</option>
              {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.title}</option>)}
            </select>
          </label>
          <label className="block text-xs font-extrabold text-[#4A4544]">
            <span>Chọn từ tất cả học phần</span>
            <select
              value={filters.topicId}
              onChange={(event) => setFilters((current) => ({ ...current, topicId: event.target.value }))}
              className="mt-1.5 w-full rounded-2xl border-2 border-[#FCE7F3] bg-white px-4 py-2.5 text-xs font-bold text-[#4A4544] outline-none transition focus:border-[#F472B6] focus:ring-2 focus:ring-pink-100"
            >
              <option value="all">Tất cả học phần ({collectionItems.length})</option>
              {matchingTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title} ({collectionItems.filter((item) => item.topicId === topic.id).length})</option>)}
            </select>
          </label>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Chọn học phần nhanh">
          <button type="button" onClick={() => setFilters((current) => ({ ...current, topicId: 'all' }))} className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${filters.topicId === 'all' ? 'border-[#F472B6] bg-[#F472B6] text-white' : 'border-slate-200 bg-white text-[#5C635D] hover:border-pink-300 hover:bg-[#FFF9FA]'}`}>Tất cả <span className="ml-1 rounded-md bg-black/5 px-1.5 py-0.5 tabular-nums">{collectionItems.length}</span></button>
          {matchingTopics.slice(0, 6).map((topic) => <button type="button" key={topic.id} onClick={() => setFilters((current) => ({ ...current, topicId: topic.id }))} className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${filters.topicId === topic.id ? 'border-[#F472B6] bg-[#F472B6] text-white' : 'border-slate-200 bg-white text-[#5C635D] hover:border-pink-300 hover:bg-[#FFF9FA]'}`}>{topic.title} <span className={`ml-1 rounded-md px-1.5 py-0.5 tabular-nums ${filters.topicId === topic.id ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>{collectionItems.filter((item) => item.topicId === topic.id).length}</span></button>)}
        </div>
        {filteredItems.length === 0 && <p role="status" className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FA] p-4 text-xs text-[#77716F]">Chưa có từ đồng nghĩa trong bộ lọc này. Hãy bổ sung synonym hoặc chọn học phần khác.</p>}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#4A4544]"><Sparkles className="h-5 w-5 text-[#F472B6]" aria-hidden="true" /> Chọn mode luyện tập</h2>
          <span className="hidden text-xs font-semibold text-[#77716F] sm:inline">Bấm Luyện ngay hoặc tùy chỉnh câu hỏi</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {modes.map(({ id, title, description, icon: Icon, iconClass, badgeClass, tone }) => {
            const canQuickStart = id === 'matching' ? eligibleCounts[id] >= 2 : eligibleCounts[id] > 0;
            return (
              <article key={id} className="synonym-mode-card group flex flex-col justify-between rounded-3xl border border-[#FCE7F3] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className={`rounded-2xl p-3 ${iconClass}`}><Icon className="h-6 w-6" aria-hidden="true" /></span>
                    <span className={`rounded-full border px-3 py-1 text-xs font-extrabold ${badgeClass}`}>{canQuickStart ? 'Có dữ liệu' : 'Chưa đủ dữ liệu'}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#4A4544] transition group-hover:text-[#F472B6]">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#77716F]">{description}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#A39A98] tabular-nums">
                    <span>{eligibleCounts[id]} từ theo bộ lọc</span>
                    <span aria-hidden="true">•</span>
                    <span>{id === 'matching' ? '4–8 cặp/vòng' : `${Math.min(questionCount, eligibleCounts[id])} câu mặc định`}</span>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startSetup(id)}
                    className={`min-h-10 rounded-xl px-3 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${tone === 'indigo' ? 'bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white' : tone === 'amber' ? 'bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white' : 'bg-[#FFF1F2] text-[#F472B6] hover:bg-[#F472B6] hover:text-white'}`}
                  >
                    Thiết lập {title}
                  </button>
                  <button
                    type="button"
                    disabled={!canQuickStart}
                    onClick={() => startSession(id)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ED4F8E] to-[#F472B6] px-3 text-xs font-extrabold text-white shadow-xs transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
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
        <section className="synonym-missing rounded-3xl border border-dashed border-[#F1BFC8] bg-white/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-[#4A4544]">Các từ chưa có synonym</h2>
              <p className="mt-1 text-xs text-[#77716F]">Bổ sung trực tiếp bằng modal sửa từ vựng để tăng kho luyện tập.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-[#FCE7F3] bg-[#FFF1F2] px-3 py-1 text-xs font-extrabold text-[#D95476] tabular-nums">{missingSynonyms.length} từ</span>
              {missingSynonyms.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllMissing((v) => !v)}
                  className="rounded-xl border border-[#FCE7F3] bg-white px-3 py-1 text-xs font-bold text-[#5C635D] hover:bg-[#FFF9FA]"
                >
                  {showAllMissing ? 'Thu gọn' : `Xem thêm (${missingSynonyms.length - 6})`}
                </button>
              )}
            </div>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(showAllMissing ? missingSynonyms : missingSynonyms.slice(0, 6)).map((vocabulary) => (
              <div key={vocabulary.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#FFF9FA] px-3 py-2.5">
                <span className="min-w-0 truncate text-sm font-bold text-[#5C635D]">{vocabulary.word}</span>
                <button type="button" onClick={() => onOpenEditVocabulary(vocabulary)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-[#D95476] hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]">Thêm synonym</button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
