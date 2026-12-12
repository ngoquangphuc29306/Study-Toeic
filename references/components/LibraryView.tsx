'use client';

import {
  ArrowRight,
  BookOpen,
  Check,
  Heart,
  Search,
  X,
} from 'lucide-react';
import {
  LR_PART_OPTIONS,
  SW_PART_OPTIONS,
  TOPIC_CATEGORIES,
} from '@/lib/knowledge-data';
import {
  computeStatusCounts,
  filterArticles,
  hasActiveFilters,
} from '@/lib/knowledge-logic';
import {
  KnowledgeArticleSummary,
  LibraryFilters,
  PartFilterValue,
  SyncStatus,
  TopicCategory,
  UserLearningState,
  ViewStatusFilter,
} from '@/lib/knowledge-types';
import SyncStatusControl from './SyncStatusControl';

interface LibraryViewProps {
  articles: KnowledgeArticleSummary[];
  filters: LibraryFilters;
  learningState: UserLearningState;
  isLoading: boolean;
  syncStatus: SyncStatus;
  onRetrySync: () => void;
  onFiltersChange: (next: LibraryFilters) => void;
  onResetFilters: () => void;
  onOpenArticle: (articleId: string, sectionId?: string) => void;
  onToggleFavorite: (articleId: string) => void;
  onClearContinueReading: () => void;
}

const VIEW_STATUS_TABS: { value: ViewStatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'favorite', label: 'Yêu thích' },
  { value: 'unread', label: 'Chưa đọc' },
  { value: 'read', label: 'Đã đọc' },
];

export default function LibraryView({
  articles,
  filters,
  learningState,
  isLoading,
  syncStatus,
  onRetrySync,
  onFiltersChange,
  onResetFilters,
  onOpenArticle,
  onToggleFavorite,
  onClearContinueReading,
}: LibraryViewProps) {
  const filteredArticles = filterArticles(articles, filters, learningState);
  const statusCounts = computeStatusCounts(articles, learningState);
  const filtersActive = hasActiveFilters(filters);

  const continueArticle = learningState.lastReading
    ? articles.find((a) => a.id === learningState.lastReading?.articleId) ?? null
    : null;

  const isPureEmptyFavorites =
    filters.status === 'favorite' &&
    learningState.favoriteIds.length === 0 &&
    filters.query.trim() === '' &&
    filters.topic === 'all' &&
    filters.part === 'all';

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
      {/* Page Title & Sync indicator */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1F1B18] dark:text-[#F3EFEA] [text-wrap:balance]">
            Kiến thức TOEIC
          </h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#5C544E] dark:text-[#A89F98]">
            Tổng hợp 42 bài học trọng tâm từ cấu trúc đề thi, ngữ pháp nền tảng đến chiến lược từng phần để bạn tra cứu nhanh và áp dụng ngay khi luyện đề.
          </p>
        </div>

        <div className="pt-1">
          <SyncStatusControl status={syncStatus} onRetry={onRetrySync} />
        </div>
      </div>

      {/* Continue Reading Block */}
      <section aria-label="Đọc tiếp" className="mt-6">
        {continueArticle && learningState.lastReading ? (
          <div className="flex flex-col gap-4 rounded-xl border border-[#ECD3DC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#4B2E39] dark:bg-[#1F1C1A]">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B625B] dark:text-[#A89F98]">
                <span className="font-semibold text-[#B43D60] dark:text-[#F093AE]">
                  Đọc tiếp
                </span>
                <span aria-hidden="true">·</span>
                <span>{continueArticle.topic}</span>
                {continueArticle.partLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{continueArticle.partLabel}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{continueArticle.readingMinutes} phút đọc</span>
              </div>

              <h2 className="text-base sm:text-[17px] font-semibold text-[#1F1B18] dark:text-[#F3EFEA] leading-snug">
                {continueArticle.title}
              </h2>

              <p className="text-sm text-[#5C544E] dark:text-[#A89F98] truncate">
                Mục đang đọc:{' '}
                <span className="font-medium text-[#36302B] dark:text-[#DDD6CF]">
                  {learningState.lastReading.sectionTitle}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onOpenArticle(
                    continueArticle.id,
                    learningState.lastReading?.sectionId
                  )
                }
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#C84B6E] px-4 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#B23D5E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1F1C1A] whitespace-nowrap shrink-0"
              >
                <span>Tiếp tục đọc</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onClearContinueReading}
                aria-label="Xóa lịch sử đọc tiếp"
                title="Xóa khỏi mục Đọc tiếp"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#EAE3DC] text-[#6B625B] transition-colors hover:bg-[#F5F1EC] hover:text-[#1F1B18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#322D29] dark:text-[#A89F98] dark:hover:bg-[#2A2522] dark:hover:text-[#F3EFEA]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-[#EAE3DC] bg-[#F7F4F0] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2E2926] dark:bg-[#1B1817]">
            <div className="flex items-start gap-3">
              <BookOpen
                className="mt-0.5 h-5 w-5 shrink-0 text-[#8D837B] dark:text-[#8E857E]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#2C2723] dark:text-[#EAE4DE]">
                  Chưa có bài để đọc tiếp
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-[#635B54] dark:text-[#A89F98]">
                  Mở bất kỳ bài học nào bên dưới — vị trí mục bạn đang xem sẽ được lưu lại tại đây.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenArticle('tinh-tu-va-trang-tu-part-5')}
              className="inline-flex items-center justify-center gap-1.5 self-start sm:self-center rounded-lg border border-[#E5D7DC] bg-white px-3.5 py-2 text-xs font-medium text-[#A93556] transition-colors hover:bg-[#FDF2F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#492D37] dark:bg-[#241E1C] dark:text-[#F49BB4] dark:hover:bg-[#2F1E25] whitespace-nowrap shrink-0"
            >
              <span>Đọc bài gợi ý</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Search & Filter Controls */}
      <section aria-label="Tìm kiếm và lọc bài học" className="mt-6 space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search input */}
          <div className="relative md:col-span-6">
            <label htmlFor="knowledge-search" className="sr-only">
              Tìm kiếm bài học TOEIC
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#857B73]"
              aria-hidden="true"
            />
            <input
              id="knowledge-search"
              type="search"
              value={filters.query}
              onChange={(e) =>
                onFiltersChange({ ...filters, query: e.target.value })
              }
              placeholder="Tìm bài theo tiêu đề, ngữ pháp, Part..."
              className="h-11 w-full rounded-lg border border-[#E2DBD4] bg-white pl-10 pr-9 text-sm text-[#1F1B18] placeholder:text-[#8E847C] transition-colors focus:border-[#C84B6E] focus:outline-none focus:ring-2 focus:ring-[#C84B6E]/20 dark:border-[#332E2A] dark:bg-[#1F1C1A] dark:text-[#F3EFEA] dark:placeholder:text-[#7D746D] dark:focus:border-[#E87A9A]"
            />
            {filters.query && (
              <button
                type="button"
                onClick={() => onFiltersChange({ ...filters, query: '' })}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#7C736B] hover:bg-[#F3EFEA] hover:text-[#1F1B18] dark:hover:bg-[#2C2724] dark:hover:text-[#F3EFEA]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Topic select */}
          <div className="md:col-span-3">
            <label htmlFor="topic-filter" className="sr-only">
              Lọc theo chủ đề
            </label>
            <select
              id="topic-filter"
              value={filters.topic}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  topic: e.target.value as TopicCategory | 'all',
                })
              }
              className="h-11 w-full rounded-lg border border-[#E2DBD4] bg-white px-3 text-sm text-[#1F1B18] transition-colors focus:border-[#C84B6E] focus:outline-none focus:ring-2 focus:ring-[#C84B6E]/20 dark:border-[#332E2A] dark:bg-[#1F1C1A] dark:text-[#F3EFEA] dark:focus:border-[#E87A9A]"
            >
              <option value="all">Tất cả chủ đề</option>
              {TOPIC_CATEGORIES.map((topic) => (
                <option key={topic} value={topic}>
                  {topic}
                </option>
              ))}
            </select>
          </div>

          {/* Part / Track select (strictly separates L&R Part 1–7 vs Speaking & Writing) */}
          <div className="md:col-span-3">
            <label htmlFor="part-filter" className="sr-only">
              Lọc theo phần thi
            </label>
            <select
              id="part-filter"
              value={filters.part}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  part: e.target.value as PartFilterValue,
                })
              }
              className="h-11 w-full rounded-lg border border-[#E2DBD4] bg-white px-3 text-sm text-[#1F1B18] transition-colors focus:border-[#C84B6E] focus:outline-none focus:ring-2 focus:ring-[#C84B6E]/20 dark:border-[#332E2A] dark:bg-[#1F1C1A] dark:text-[#F3EFEA] dark:focus:border-[#E87A9A]"
            >
              <option value="all">Tất cả phần thi</option>
              <optgroup label="Listening & Reading (Part 1–7)">
                {LR_PART_OPTIONS.map((part) => (
                  <option key={part} value={part}>
                    {part}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Speaking & Writing (riêng biệt)">
                {SW_PART_OPTIONS.map((track) => (
                  <option key={track} value={track}>
                    {track === 'Speaking' ? 'Speaking (Q1–Q11)' : 'Writing (Q1–Q8)'}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Kiến thức chung">
                <option value="Chung">Tổng quan & phương pháp</option>
              </optgroup>
            </select>
          </div>
        </div>

        {/* Status tabs + Result count */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
          <div
            role="tablist"
            aria-label="Lọc theo trạng thái đọc"
            className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#EFEAE4] p-1 dark:bg-[#231F1D]"
          >
            {VIEW_STATUS_TABS.map((tab) => {
              const active = filters.status === tab.value;
              const count = statusCounts[tab.value];
              return (
                <button
                  key={tab.value}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() =>
                    onFiltersChange({ ...filters, status: tab.value })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-[13px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] ${
                    active
                      ? 'bg-white text-[#1F1B18] shadow-xs dark:bg-[#161413] dark:text-[#F3EFEA]'
                      : 'text-[#5C544E] hover:text-[#1F1B18] dark:text-[#A89F98] dark:hover:text-[#F3EFEA]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active
                        ? 'text-[#B43D60] dark:text-[#F093AE]'
                        : 'text-[#847A72] dark:text-[#847B74]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 text-xs sm:text-[13px] text-[#635B54] dark:text-[#A89F98]">
            <p className="tabular-nums" data-testid="result-count">
              Hiển thị{' '}
              <span className="font-semibold text-[#1F1B18] dark:text-[#F3EFEA]">
                {filteredArticles.length}
              </span>{' '}
              / {articles.length} bài học
            </p>
            {filtersActive && (
              <button
                type="button"
                onClick={onResetFilters}
                className="font-medium text-[#B43D60] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] rounded px-1 whitespace-nowrap shrink-0 dark:text-[#F093AE]"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Article List / States */}
      <section aria-label="Danh sách bài học" className="mt-5">
        {isLoading ? (
          <div
            aria-busy="true"
            aria-label="Đang tải danh sách bài học"
            className="rounded-xl border border-[#EAE3DC] bg-white divide-y divide-[#F0EBE6] dark:border-[#2E2926] dark:bg-[#1F1C1A] dark:divide-[#2A2623]"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="p-5 animate-pulse space-y-2.5">
                <div className="flex items-center gap-3">
                  <div className="h-3 w-20 rounded bg-[#EAE3DC] dark:bg-[#302B28]" />
                  <div className="h-3 w-14 rounded bg-[#EFEAE4] dark:bg-[#2A2623]" />
                  <div className="h-3 w-16 rounded bg-[#EFEAE4] dark:bg-[#2A2623]" />
                </div>
                <div className="h-5 w-3/4 sm:w-1/2 rounded bg-[#E6DFD8] dark:bg-[#332E2A]" />
                <div className="h-4 w-full sm:w-5/6 rounded bg-[#F1ECE7] dark:bg-[#292522]" />
              </div>
            ))}
          </div>
        ) : isPureEmptyFavorites ? (
          <div className="rounded-xl border border-[#EAE3DC] bg-white px-6 py-12 text-center dark:border-[#2E2926] dark:bg-[#1F1C1A]">
            <Heart
              className="mx-auto h-7 w-7 text-[#C8A7B1] dark:text-[#6D4754]"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-base font-semibold text-[#1F1B18] dark:text-[#F3EFEA]">
              Chưa có bài yêu thích
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#635B54] dark:text-[#A89F98]">
              Đánh dấu yêu thích các bài ngữ pháp hoặc chiến lược bạn hay tra cứu lại để mở nhanh ngay tại đây.
            </p>
            <button
              type="button"
              onClick={() =>
                onFiltersChange({ ...filters, status: 'all' })
              }
              className="mt-5 inline-flex items-center justify-center rounded-lg border border-[#E2DBD4] bg-[#FAF8F6] px-4 py-2 text-sm font-medium text-[#1F1B18] transition-colors hover:bg-[#F2ECE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#332E2A] dark:bg-[#26221F] dark:text-[#F3EFEA] dark:hover:bg-[#302B28]"
            >
              Xem tất cả 42 bài học
            </button>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-xl border border-[#EAE3DC] bg-white px-6 py-12 text-center dark:border-[#2E2926] dark:bg-[#1F1C1A]">
            <Search
              className="mx-auto h-7 w-7 text-[#A39A92] dark:text-[#6E6660]"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-base font-semibold text-[#1F1B18] dark:text-[#F3EFEA]">
              Không tìm thấy bài học phù hợp
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#635B54] dark:text-[#A89F98]">
              {filters.query.trim()
                ? `Không có kết quả nào khớp với “${filters.query.trim()}” trong bộ lọc hiện tại. Hãy thử từ khóa ngắn hơn hoặc đặt lại bộ lọc.`
                : 'Không có bài học nào khớp với tổ hợp bộ lọc bạn đang chọn.'}
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#C84B6E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#B23D5E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E]"
            >
              Đặt lại bộ lọc
            </button>
          </div>
        ) : (
          <ul
            data-testid="article-list"
            className="rounded-xl border border-[#EAE3DC] bg-white divide-y divide-[#F0EBE6] dark:border-[#2E2926] dark:bg-[#1F1C1A] dark:divide-[#2A2623]"
          >
            {filteredArticles.map((article) => {
              const isFav = learningState.favoriteIds.includes(article.id);
              const isRead = learningState.readIds.includes(article.id);
              const isInProgress =
                !isRead &&
                Boolean(learningState.sectionByArticle[article.id]);
              const isSW = article.examTrack === 'speaking-writing';

              return (
                <li
                  key={article.id}
                  className="group flex items-start justify-between gap-3 px-4 py-4 sm:px-5 sm:py-4 transition-colors duration-150 hover:bg-[#FCF9F7] dark:hover:bg-[#24201E]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenArticle(article.id)}
                    className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] rounded-md"
                  >
                    {/* Clean unboxed metadata line (Zero-pill discipline) */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B625B] dark:text-[#9D948C]">
                      <span className="font-medium text-[#4A433D] dark:text-[#C9C0B9]">
                        {article.topic}
                      </span>

                      {article.partLabel && (
                        <span className="inline-flex items-center gap-2">
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              isSW
                                ? 'font-mono text-[11px] text-[#7D4B63] dark:text-[#DDA3BC]'
                                : 'font-mono text-[11px] text-[#6B625B] dark:text-[#9D948C]'
                            }
                          >
                            {article.partLabel}
                          </span>
                        </span>
                      )}

                      <span className="inline-flex items-center gap-2 tabular-nums">
                        <span aria-hidden="true">·</span>
                        <span>{article.readingMinutes} phút đọc</span>
                      </span>

                      {article.hasUpdate && (
                        <span className="inline-flex items-center gap-2 font-medium text-[#A15C07] dark:text-[#FBBF24]">
                          <span aria-hidden="true" className="text-[#8E847C]">·</span>
                          <span>Có cập nhật</span>
                        </span>
                      )}

                      {isRead && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D] dark:text-[#4ADE80]">
                          <span aria-hidden="true" className="text-[#8E847C] mr-0.5">·</span>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Đã đọc</span>
                        </span>
                      )}

                      {isInProgress && (
                        <span className="inline-flex items-center gap-2 font-medium text-[#B43D60] dark:text-[#F093AE]">
                          <span aria-hidden="true" className="text-[#8E847C]">·</span>
                          <span>Đang đọc</span>
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1 text-[15px] sm:text-base font-semibold leading-snug text-[#1F1B18] transition-colors group-hover:text-[#A93556] dark:text-[#F3EFEA] dark:group-hover:text-[#F49BB4]">
                      {article.title}
                    </h3>

                    <p className="mt-1 text-sm leading-relaxed text-[#5C544E] dark:text-[#A89F98] line-clamp-2">
                      {article.description}
                    </p>
                  </button>

                  {/* Favorite toggle button */}
                  <div className="shrink-0 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(article.id)}
                      aria-label={
                        isFav
                          ? `Bỏ yêu thích bài ${article.title}`
                          : `Yêu thích bài ${article.title}`
                      }
                      aria-pressed={isFav}
                      className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] ${
                        isFav
                          ? 'text-[#C84B6E] bg-[#FDF2F5] hover:bg-[#F9E3EA] dark:text-[#F08DAA] dark:bg-[#2F1E25] dark:hover:bg-[#3C252E]'
                          : 'text-[#9A9088] hover:bg-[#F3EFEA] hover:text-[#C84B6E] dark:text-[#7D746D] dark:hover:bg-[#2C2724] dark:hover:text-[#F08DAA]'
                      }`}
                    >
                      <Heart
                        className={`h-[18px] w-[18px] ${isFav ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
