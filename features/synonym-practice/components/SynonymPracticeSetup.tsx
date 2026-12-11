/*
 * Quick-filter topic chips ported from Lucian UX/UI Prompt (#019 Interest chips).
 * Copyright (c) Lucian Labs — MIT License (https://lucianlabs.dev/uxui-prompt)
 */
import './lucian-synonym.css';
import { useMemo } from 'react';
import { ArrowLeft, Check, Play, SlidersHorizontal } from 'lucide-react';
import type { Collection, Topic } from '../../../lib/types';
import type { SynonymPracticeFilters, SynonymPracticeItem, SynonymPracticeMode, SynonymQuestionCount } from '../types';
import { getEligibleSynonymItems, getFilteredSynonymItems } from '../services/synonymPracticeService';

interface SynonymPracticeSetupProps {
  items: SynonymPracticeItem[];
  eligibleItems?: SynonymPracticeItem[];
  topics: Topic[];
  collections: Collection[];
  mode: SynonymPracticeMode;
  filters: SynonymPracticeFilters;
  questionCount: SynonymQuestionCount;
  onFiltersChange: (filters: SynonymPracticeFilters) => void;
  onQuestionCountChange: (count: SynonymQuestionCount) => void;
  onStart: () => void;
  onBack: () => void;
}

const modeLabels: Record<SynonymPracticeMode, { title: string; description: string; tone: 'rose' | 'indigo' | 'amber' }> = {
  'multiple-choice': { title: 'Chọn đáp án', description: 'Tìm một synonym đúng trong bốn lựa chọn.', tone: 'rose' },
  matching: { title: 'Nối cặp', description: 'Ghép từ gốc với synonym tương ứng.', tone: 'rose' },
  'select-all': { title: 'Chọn tất cả', description: 'Chọn chính xác toàn bộ synonym đúng.', tone: 'indigo' },
  typing: { title: 'Gõ đáp án', description: 'Tự gõ một synonym bạn nhớ được.', tone: 'amber' },
};

export function SynonymPracticeSetup({ items, eligibleItems, topics, collections, mode, filters, questionCount, onFiltersChange, onQuestionCountChange, onStart, onBack }: SynonymPracticeSetupProps) {
  const collectionItems = items.filter((item) => filters.collectionId === 'all' || item.collectionId === filters.collectionId);
  const filteredItems = useMemo(() => getFilteredSynonymItems(items, filters.collectionId, filters.topicId), [items, filters.collectionId, filters.topicId]);
  const eligibleCount = useMemo(() => (eligibleItems ?? getEligibleSynonymItems(mode, filteredItems)).length, [eligibleItems, mode, filteredItems]);
  const selectedCount = mode === 'matching' ? (eligibleCount >= 2 ? 1 : 0) : questionCount === 'all' ? eligibleCount : Math.min(questionCount, eligibleCount);
  const matchingTopics = topics.filter((topic) => filters.collectionId === 'all' || topic.collection_id === filters.collectionId);
  const selectedMode = modeLabels[mode];
  const toneClasses = {
    rose: 'border-accent/30 bg-tint text-accent-text',
    indigo: 'border-sky-fg/30 bg-sky-bg text-sky-fg',
    amber: 'border-no-text/30 bg-no-bg text-no-text',
  } as const;
  const countOptions: Array<{ key: string; label: string; value: SynonymQuestionCount; disabled: boolean }> = [
    { key: '10', label: '10', value: 10, disabled: false },
    { key: '20', label: '20', value: 20, disabled: false },
    {
      key: 'all',
      label: 'Tất cả',
      value: 'all',
      disabled: eligibleCount === 0,
    },
  ];

  return (
    <section className="ux-synonym mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Thoát"
          className="inline-flex shrink-0 items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm font-bold text-ink-2 transition hover:border-accent/40 hover:bg-canvas-2 hover:text-ink active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Thoát</span>
        </button>
        <div>
          <h1 className="text-lg font-black text-ink sm:text-xl">Cấu hình phiên luyện tập</h1>
          <p className="text-xs font-medium text-ink-2">Chọn chủ đề, số câu và bắt đầu chế độ {selectedMode.title.toLowerCase()}.</p>
        </div>
      </div>

      <div className="rounded-3xl border border-line bg-surface p-5 shadow-[0_10px_28px_rgba(236,72,153,0.07)] sm:p-8">
        <div className="flex items-start gap-3.5">
          <div className={`rounded-2xl border p-3 ${toneClasses[selectedMode.tone]}`}>
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${toneClasses[selectedMode.tone]}`}>
              {selectedMode.title}
            </span>
            <p className="mt-2 text-sm font-medium text-ink-2">{selectedMode.description}</p>
          </div>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-extrabold text-ink">
            Bộ sưu tập
            <select
              value={filters.collectionId}
              onChange={(event) => onFiltersChange({ collectionId: event.target.value, topicId: 'all' })}
              className="mt-2 w-full rounded-2xl border border-line bg-canvas-2 px-4 py-3 text-xs font-bold text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent"
            >
              <option value="all">Tất cả bộ sưu tập</option>
              {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.title}</option>)}
            </select>
          </label>
          <label className="block text-xs font-extrabold text-ink">
            Chọn từ tất cả học phần
            <select
              value={filters.topicId}
              onChange={(event) => onFiltersChange({ ...filters, topicId: event.target.value })}
              className="mt-2 w-full rounded-2xl border border-line bg-canvas-2 px-4 py-3 text-xs font-bold text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent"
            >
              <option value="all">Tất cả học phần ({collectionItems.length})</option>
              {matchingTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title} ({collectionItems.filter((item) => item.topicId === topic.id).length})</option>)}
            </select>
          </label>
        </div>

        <div className="mt-3.5">
          <span className="sr-only">Section / học phần</span>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              aria-pressed={filters.topicId === 'all'}
              onClick={() => onFiltersChange({ ...filters, topicId: 'all' })}
              className={`u019-chip shrink-0 border ${
                filters.topicId === 'all'
                  ? 'border-accent bg-accent text-on-accent'
                  : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
              }`}
            >
              <i aria-hidden="true">
                <svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.4" /></svg>
              </i>
              Tất cả <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${filters.topicId === 'all' ? 'bg-surface/20 text-on-accent' : 'bg-tint text-accent-text'}`}>{collectionItems.length}</span>
            </button>
            {matchingTopics.slice(0, 8).map((topic) => {
              const active = filters.topicId === topic.id;
              return (
                <button
                  type="button"
                  key={topic.id}
                  aria-pressed={active}
                  onClick={() => onFiltersChange({ ...filters, topicId: topic.id })}
                  className={`u019-chip shrink-0 border ${
                    active
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
                  }`}
                >
                  <i aria-hidden="true">
                    <svg viewBox="0 0 16 16"><path d="M3.5 8.4l3 3 6-6.4" /></svg>
                  </i>
                  {topic.title}<span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${active ? 'bg-surface/20 text-on-accent' : 'bg-tint text-ink-2'}`}>{collectionItems.filter((item) => item.topicId === topic.id).length}</span>
                </button>
              );
            })}
          </div>
        </div>
        {selectedCount < 1 && (
          <p role="status" className="mt-3 rounded-2xl border border-line bg-canvas-2 p-4 text-xs font-medium text-ink-2">
            Chưa đủ từ đồng nghĩa trong bộ lọc này để luyện tập. Hãy bổ sung synonym hoặc chọn học phần khác.
          </p>
        )}

        {mode !== 'matching' && (
          <div className="mt-6 space-y-2.5 border-t border-line pt-5">
            <span className="block text-xs font-extrabold text-ink">Số câu</span>
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-tint/65 p-1">
              {countOptions.map((opt) => {
                const active = questionCount === opt.value;
                return (
                  <button
                    type="button"
                    key={opt.key}
                    disabled={opt.disabled}
                    aria-pressed={active}
                    onClick={() => onQuestionCountChange(opt.value)}
                    className={`min-h-10 rounded-xl px-3 text-xs font-extrabold transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer ${
                      active
                        ? 'bg-surface text-accent-text shadow-sm ring-1 ring-line/60'
                        : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6 rounded-2xl border border-line bg-canvas-2 p-4 text-xs text-ink-2">
          <div className="mb-2 font-extrabold text-ink">Tóm tắt cấu hình</div>
          <div className="flex justify-between gap-4">
            <span>Chế độ</span>
            <strong className="text-ink">{selectedMode.title}</strong>
          </div>
          <div className="mt-1.5 flex justify-between gap-4">
            <span>Vocabulary đủ điều kiện</span>
            <strong className="text-ok-text tabular-nums">{eligibleCount} từ</strong>
          </div>
          <div className="mt-1.5 flex justify-between gap-4">
            <span>Phiên sẽ luyện</span>
            <strong className="text-accent-text tabular-nums">{mode === 'matching' ? '1 round' : `${selectedCount} câu`}</strong>
          </div>
        </div>

        <button
          type="button"
          disabled={selectedCount < 1 || (mode === 'matching' && eligibleCount < 2)}
          onClick={onStart}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3.5 text-sm font-extrabold text-on-accent shadow-[0_8px_20px_rgba(236,72,153,0.28)] transition hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Bắt đầu luyện tập
        </button>
        {mode === 'matching' && eligibleCount >= 2 && (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs font-medium text-ink-2">
            <Check className="h-3.5 w-3.5 text-ok-text" aria-hidden="true" /> Round có 4–8 cặp khi đủ dữ liệu.
          </p>
        )}
      </div>
    </section>
  );
}
