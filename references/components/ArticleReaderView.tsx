'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Heart,
  Info,
  List,
  MessageSquareText,
  X,
} from 'lucide-react';
import {
  KnowledgeArticleDetail,
  KnowledgeArticleSummary,
  SyncStatus,
} from '@/lib/knowledge-types';
import ArticleExercises from './ArticleExercises';
import SyncStatusControl from './SyncStatusControl';

interface ArticleReaderViewProps {
  article: KnowledgeArticleDetail;
  relatedArticles: KnowledgeArticleSummary[];
  isFavorite: boolean;
  isRead: boolean;
  initialSectionId?: string;
  syncStatus: SyncStatus;
  onRetrySync: () => void;
  onBackToLibrary: () => void;
  onToggleFavorite: () => void;
  onToggleRead: () => void;
  onSaveSection: (sectionId: string, sectionTitle: string) => void;
  onOpenRelated: (articleId: string) => void;
}

interface TocItem {
  id: string;
  title: string;
}

export default function ArticleReaderView({
  article,
  relatedArticles,
  isFavorite,
  isRead,
  initialSectionId,
  syncStatus,
  onRetrySync,
  onBackToLibrary,
  onToggleFavorite,
  onToggleRead,
  onSaveSection,
  onOpenRelated,
}: ArticleReaderViewProps) {
  const tocItems: TocItem[] = useMemo(
    () => [
      ...article.sections.map((s) => ({ id: s.id, title: s.title })),
      { id: 'bai-tap-thuc-hanh', title: 'Bài tập thực hành' },
      { id: 'nguon-tham-khao', title: 'Nguồn tham khảo' },
    ],
    [article.sections]
  );

  const [activeSectionId, setActiveSectionId] = useState<string>(
    initialSectionId || tocItems[0]?.id || ''
  );
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState<string | null>(null);

  const onSaveSectionRef = useRef(onSaveSection);
  useEffect(() => {
    onSaveSectionRef.current = onSaveSection;
  }, [onSaveSection]);

  const didInitialScrollRef = useRef(false);

  // Restore saved section ONCE on mount if navigated via "Đọc tiếp" (never hijacks scrolling afterwards)
  useEffect(() => {
    didInitialScrollRef.current = false;
    if (initialSectionId && !didInitialScrollRef.current) {
      const targetMeta = tocItems.find((item) => item.id === initialSectionId);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(initialSectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setActiveSectionId(initialSectionId);
          if (targetMeta) {
            setRestoredNotice(`Đã đưa bạn về mục đang đọc: ${targetMeta.title}`);
          }
        }
        didInitialScrollRef.current = true;
      }, 80);
      return () => window.clearTimeout(timer);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
      setActiveSectionId(tocItems[0]?.id || '');
      setRestoredNotice(null);
      didInitialScrollRef.current = true;
    }
  }, [article.id, initialSectionId, tocItems]);

  // Passive scroll spy for all TOC items + quiet debounced progress save (never auto-scrolls or marks read!)
  useEffect(() => {
    const allIds = tocItems.map((item) => item.id);
    const elements = allIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    let saveTimer: number | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible.length > 0) {
          const topId = visible[0].target.id;
          setActiveSectionId(topId);

          const matched = tocItems.find(
            (item) => item.id === topId && item.id !== 'nguon-tham-khao'
          );
          if (matched) {
            if (saveTimer !== null) {
              window.clearTimeout(saveTimer);
            }
            saveTimer = window.setTimeout(() => {
              onSaveSectionRef.current(matched.id, matched.title);
            }, 600);
          }
        }
      },
      {
        rootMargin: '-10% 0px -65% 0px',
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      if (saveTimer !== null) {
        window.clearTimeout(saveTimer);
      }
    };
  }, [article.id, tocItems]);

  const handleTocClick = (item: TocItem) => {
    setMobileTocOpen(false);
    setActiveSectionId(item.id);
    const el = document.getElementById(item.id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (item.id !== 'nguon-tham-khao') {
      onSaveSection(item.id, item.title);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
      {/* Compact Breadcrumb & Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE3DC] dark:border-[#2C2724]">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            onClick={onBackToLibrary}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 -ml-2 font-medium text-[#4A433D] transition-colors hover:bg-[#EFEAE4] hover:text-[#1F1B18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:text-[#C5BDB6] dark:hover:bg-[#26221F] dark:hover:text-[#F3EFEA]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại thư viện</span>
          </button>

          <nav
            aria-label="Breadcrumb"
            className="hidden sm:flex items-center gap-1.5 text-xs text-[#7D746D] dark:text-[#8E857E]"
          >
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={onBackToLibrary}
              className="hover:text-[#1F1B18] dark:hover:text-[#F3EFEA] hover:underline"
            >
              Kiến thức TOEIC
            </button>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="text-[#4A433D] dark:text-[#C5BDB6]">
              {article.topic}
            </span>
          </nav>
        </div>

        <SyncStatusControl status={syncStatus} onRetry={onRetrySync} />
      </div>

      {/* Restored section gentle notice (only when opened via Continue Reading) */}
      {restoredNotice && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#ECD3DC] bg-[#FDF6F8] px-3.5 py-2.5 text-xs sm:text-sm text-[#7B2841] dark:border-[#4B2E39] dark:bg-[#26191E] dark:text-[#F2BDCB]">
          <span>{restoredNotice}</span>
          <button
            type="button"
            onClick={() => setRestoredNotice(null)}
            aria-label="Đóng thông báo vị trí đọc"
            className="shrink-0 rounded p-1 hover:bg-[#F5DCE4] dark:hover:bg-[#3A222B]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main 2-column reading frame (Desktop: comfortable prose + sticky TOC; Mobile: 1 column) */}
      <div className="mt-6 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,700px)_248px] xl:items-start xl:justify-between">
        {/* Primary reading column */}
        <article className="min-w-0">
          {/* Compact Article Header — straight into knowledge without oversized hero */}
          <header className="pb-6 border-b border-[#EAE3DC] dark:border-[#2C2724]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-[13px] text-[#6B625B] dark:text-[#9D948C]">
              <span className="font-semibold text-[#A93556] dark:text-[#F093AE]">
                {article.topic}
              </span>
              {article.partLabel && (
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-xs">{article.partLabel}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-2 tabular-nums">
                <span aria-hidden="true">·</span>
                <span>{article.readingMinutes} phút đọc</span>
              </span>
              {article.hasUpdate && (
                <span className="inline-flex items-center gap-2 font-medium text-[#A15C07] dark:text-[#FBBF24]">
                  <span aria-hidden="true" className="text-[#8E847C]">·</span>
                  <span>
                    Có cập nhật
                    {article.updatedLabel ? ` — ${article.updatedLabel}` : ''}
                  </span>
                </span>
              )}
            </div>

            <h1 className="mt-2.5 text-2xl sm:text-[30px] font-bold leading-tight tracking-tight text-[#1F1B18] dark:text-[#F3EFEA] [text-wrap:balance]">
              {article.title}
            </h1>

            <p className="mt-3 text-[15px] sm:text-base leading-relaxed text-[#524A44] dark:text-[#B5ACA4]">
              {article.description}
            </p>

            {/* Inline Action Bar (never overlays reading content) */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onToggleRead}
                aria-pressed={isRead}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] whitespace-nowrap shrink-0 ${
                  isRead
                    ? 'border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] dark:border-[#245A38] dark:bg-[#14261B] dark:text-[#4ADE80] dark:hover:bg-[#1A3324]'
                    : 'bg-[#C84B6E] text-white hover:bg-[#B23D5E]'
                }`}
              >
                {isRead ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{isRead ? 'Đã đọc' : 'Đánh dấu đã đọc'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleFavorite}
                aria-pressed={isFavorite}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] whitespace-nowrap shrink-0 ${
                  isFavorite
                    ? 'border-[#ECC8D4] bg-[#FDF2F5] text-[#A93556] hover:bg-[#F9E3EA] dark:border-[#53303E] dark:bg-[#2F1E25] dark:text-[#F49BB4] dark:hover:bg-[#3C252E]'
                    : 'border-[#E2DBD4] bg-white text-[#3D3631] hover:bg-[#F5F1EC] dark:border-[#332E2A] dark:bg-[#1F1C1A] dark:text-[#E5DFD9] dark:hover:bg-[#2A2522]'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                <span>{isFavorite ? 'Đã yêu thích' : 'Yêu thích'}</span>
              </button>
            </div>
          </header>

          {/* Collapsible Mobile / Tablet TOC (< xl) */}
          <div className="mt-5 xl:hidden">
            <div className="rounded-xl border border-[#EAE3DC] bg-white dark:border-[#2E2926] dark:bg-[#1F1C1A]">
              <button
                type="button"
                onClick={() => setMobileTocOpen((prev) => !prev)}
                aria-expanded={mobileTocOpen}
                aria-controls="mobile-toc-panel"
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-[#1F1B18] dark:text-[#F3EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] rounded-xl"
              >
                <span className="inline-flex items-center gap-2">
                  <List className="h-4 w-4 text-[#C84B6E] dark:text-[#E87A9A]" aria-hidden="true" />
                  Mục lục bài viết
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#6B625B] transition-transform duration-150 ${
                    mobileTocOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {mobileTocOpen && (
                <nav
                  id="mobile-toc-panel"
                  aria-label="Mục lục bài viết"
                  className="border-t border-[#EFEAE5] px-2 py-2 dark:border-[#2C2724]"
                >
                  <ul className="space-y-0.5">
                    {tocItems.map((item) => {
                      const active = activeSectionId === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleTocClick(item)}
                            className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                              active
                                ? 'bg-[#FDF2F5] font-medium text-[#A93556] dark:bg-[#2F1E25] dark:text-[#F49BB4]'
                                : 'text-[#524A44] hover:bg-[#F5F1EC] dark:text-[#B5ACA4] dark:hover:bg-[#26221F]'
                            }`}
                          >
                            {item.title}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </nav>
              )}
            </div>
          </div>

          {/* Article Body Sections */}
          <div className="mt-7 space-y-10">
            {article.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-20 space-y-4"
              >
                <h2 className="text-xl font-bold tracking-tight text-[#1F1B18] dark:text-[#F3EFEA] leading-snug">
                  {section.title}
                </h2>

                {section.paragraphs.map((paragraph, pIdx) => (
                  <p
                    key={pIdx}
                    className="text-[15.5px] sm:text-base leading-[1.78] text-[#2C2723] dark:text-[#E5DFD9]"
                  >
                    {paragraph}
                  </p>
                ))}

                {section.bullets && section.bullets.length > 0 && (
                  <ul className="list-disc space-y-2.5 pl-5 text-[15.5px] sm:text-base leading-[1.72] text-[#2C2723] dark:text-[#E5DFD9] marker:text-[#C84B6E] dark:marker:text-[#E87A9A]">
                    {section.bullets.map((bullet, bIdx) => (
                      <li key={bIdx} className="pl-1">
                        {bullet}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Horizontally scrollable comparison table — never overflows page width on mobile */}
                {section.table && (
                  <div className="my-5">
                    <div
                      data-testid="comparison-table-wrapper"
                      className="overflow-x-auto rounded-xl border border-[#E8E2DC] bg-white dark:border-[#2E2926] dark:bg-[#1F1C1A]"
                    >
                      <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                        {section.table.caption && (
                          <caption className="border-b border-[#EFEAE5] bg-[#FAF8F6] px-4 py-2.5 text-left text-xs font-medium text-[#5C544E] dark:border-[#2C2724] dark:bg-[#191615] dark:text-[#A89F98]">
                            {section.table.caption}
                          </caption>
                        )}
                        <thead>
                          <tr className="border-b border-[#EAE3DC] bg-[#F7F3EF] dark:border-[#2E2926] dark:bg-[#24201E]">
                            {section.table.headers.map((header, hIdx) => (
                              <th
                                key={hIdx}
                                scope="col"
                                className="px-4 py-3 text-xs font-semibold text-[#3D3631] dark:text-[#EAE4DE]"
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0EBE6] dark:divide-[#2A2623]">
                          {section.table.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="align-top transition-colors hover:bg-[#FCF9F7] dark:hover:bg-[#24201E]"
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-4 py-3 leading-relaxed ${
                                    cIdx === 0
                                      ? 'font-medium text-[#1F1B18] dark:text-[#F3EFEA]'
                                      : 'text-[#4A433D] dark:text-[#CFC7C0]'
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#7D746D] sm:hidden dark:text-[#8E857E]">
                      Vuốt ngang bảng để xem đầy đủ các cột.
                    </p>
                  </div>
                )}

                {/* English / Vietnamese Examples */}
                {section.examples && section.examples.length > 0 && (
                  <div className="space-y-3 pt-1">
                    {section.examples.map((ex, eIdx) => (
                      <div
                        key={eIdx}
                        className="rounded-xl border border-[#EAE3DC] bg-white p-4 sm:p-5 dark:border-[#2E2926] dark:bg-[#1F1C1A]"
                      >
                        <p className="text-[15px] sm:text-base font-medium leading-relaxed text-[#1F1B18] dark:text-[#F3EFEA]">
                          “{ex.sentence}”
                        </p>
                        {ex.highlight && (
                          <p className="mt-2 font-mono text-xs text-[#A93556] dark:text-[#F093AE]">
                            Cấu trúc: {ex.highlight}
                          </p>
                        )}
                        <p className="mt-1.5 text-sm leading-relaxed text-[#5C544E] dark:text-[#A89F98]">
                          Dịch nghĩa: {ex.translation}
                        </p>
                        {ex.note && (
                          <p className="mt-2 border-t border-[#F0EBE6] pt-2 text-xs leading-relaxed text-[#635B54] dark:border-[#2C2724] dark:text-[#A89F98]">
                            {ex.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Gentle Callout Note (all-around hairline border, NO thick left accent bar) */}
                {section.callout && (
                  <div className="rounded-xl border border-[#ECD3DC] bg-[#FDF6F8] p-4 sm:p-5 dark:border-[#4B2E39] dark:bg-[#24191E]">
                    <div className="flex items-start gap-2.5">
                      <Info
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#B43D60] dark:text-[#F093AE]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#7E2440] dark:text-[#F6B3C7]">
                          {section.callout.label}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-[#4B363C] dark:text-[#DFCFD4]">
                          {section.callout.content}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Text-Only Dialogue / Picture Illustration — NO fake Play button! */}
                {section.textIllustration && (
                  <div
                    data-testid="text-only-illustration"
                    className="rounded-xl border border-[#E6DFD8] bg-[#F8F5F1] p-4 sm:p-5 dark:border-[#322D29] dark:bg-[#1D1A18]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE3DC] dark:border-[#2E2926]">
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#1F1B18] dark:text-[#F3EFEA]">
                        <MessageSquareText
                          className="h-4 w-4 text-[#C84B6E] dark:text-[#E87A9A] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{section.textIllustration.title}</span>
                      </div>
                      <span className="text-xs font-medium text-[#7D6652] dark:text-[#D5B89A]">
                        {section.textIllustration.notice}
                      </span>
                    </div>

                    <p className="mt-3 text-xs sm:text-sm italic text-[#5C544E] dark:text-[#A89F98]">
                      {section.textIllustration.context}
                    </p>

                    <div className="mt-3 space-y-3">
                      {section.textIllustration.lines.map((line, lIdx) => (
                        <div
                          key={lIdx}
                          className="rounded-lg bg-white px-3.5 py-2.5 border border-[#EFEAE5] dark:bg-[#161413] dark:border-[#2A2623]"
                        >
                          <p className="text-sm sm:text-[15px] leading-relaxed text-[#1F1B18] dark:text-[#F3EFEA]">
                            {line.speaker && (
                              <strong className="mr-2 font-semibold text-[#A93556] dark:text-[#F093AE]">
                                {line.speaker}:
                              </strong>
                            )}
                            {line.text}
                          </p>
                          {line.translation && (
                            <p className="mt-1 text-xs sm:text-[13px] text-[#635B54] dark:text-[#9D948C]">
                              {line.translation}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#4A433D] dark:text-[#CFC7C0]">
                      <strong className="font-semibold text-[#1F1B18] dark:text-[#F3EFEA]">
                        Điểm cần rút ra:
                      </strong>{' '}
                      {section.textIllustration.takeaway}
                    </p>
                  </div>
                )}
              </section>
            ))}

            {/* Interactive Exercises (keyed by article.id so attempts reset cleanly when opening another article) */}
            <ArticleExercises
              key={article.id}
              questions={article.quiz}
              essayPrompt={article.essayPrompt}
            />

            {/* Explicit End-of-Article Read Toggle Reminder */}
            <div className="flex flex-col gap-3 rounded-xl border border-[#EAE3DC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#2E2926] dark:bg-[#1F1C1A]">
              <div>
                <p className="text-sm font-semibold text-[#1F1B18] dark:text-[#F3EFEA]">
                  {isRead
                    ? 'Bạn đã đánh dấu hoàn thành bài học này'
                    : 'Hoàn thành xong phần kiến thức?'}
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-[#635B54] dark:text-[#A89F98]">
                  Hệ thống chỉ cập nhật trạng thái “Đã đọc” khi bạn chủ động xác nhận.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleRead}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] whitespace-nowrap shrink-0 ${
                  isRead
                    ? 'border border-[#DDD5CD] bg-[#FAF8F6] text-[#3D3631] hover:bg-[#EFEAE4] dark:border-[#3A3430] dark:bg-[#26221F] dark:text-[#E5DFD9] dark:hover:bg-[#312C28]'
                    : 'bg-[#C84B6E] text-white hover:bg-[#B23D5E]'
                }`}
              >
                {isRead ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
                    <span>Bỏ đánh dấu đã đọc</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Đánh dấu đã đọc</span>
                  </>
                )}
              </button>
            </div>

            {/* References */}
            <section
              id="nguon-tham-khao"
              aria-labelledby="heading-references"
              className="scroll-mt-20 pt-6 border-t border-[#EAE3DC] dark:border-[#2E2926]"
            >
              <h2
                id="heading-references"
                className="text-base font-bold text-[#1F1B18] dark:text-[#F3EFEA]"
              >
                Nguồn tham khảo
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-[#5C544E] dark:text-[#A89F98]">
                {article.references.map((ref, idx) => (
                  <li key={idx} className="leading-relaxed">
                    <span className="font-medium text-[#2C2723] dark:text-[#E5DFD9]">
                      {ref.title}
                    </span>{' '}
                    — {ref.source}
                    {ref.note ? `. ${ref.note}` : ''}
                  </li>
                ))}
              </ul>
            </section>

            {/* Related Articles */}
            {relatedArticles.length > 0 && (
              <section
                aria-labelledby="heading-related"
                className="pt-6 border-t border-[#EAE3DC] dark:border-[#2E2926]"
              >
                <h2
                  id="heading-related"
                  className="text-base font-bold text-[#1F1B18] dark:text-[#F3EFEA]"
                >
                  Bài học liên quan
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {relatedArticles.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onOpenRelated(rel.id)}
                      className="group flex flex-col justify-between rounded-xl border border-[#EAE3DC] bg-white p-4 text-left transition-colors duration-150 hover:border-[#E2C2CD] hover:bg-[#FCF9F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] dark:border-[#2E2926] dark:bg-[#1F1C1A] dark:hover:border-[#53303E] dark:hover:bg-[#24201E]"
                    >
                      <div>
                        <p className="text-xs text-[#6B625B] dark:text-[#9D948C]">
                          {rel.topic}
                          {rel.partLabel ? ` · ${rel.partLabel}` : ''}
                        </p>
                        <h3 className="mt-1.5 text-sm font-semibold leading-snug text-[#1F1B18] group-hover:text-[#A93556] dark:text-[#F3EFEA] dark:group-hover:text-[#F49BB4]">
                          {rel.title}
                        </h3>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs text-[#7D746D] dark:text-[#8E857E]">
                        <span className="tabular-nums">{rel.readingMinutes} phút đọc</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 text-[#C84B6E] dark:text-[#E87A9A]"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </article>

        {/* Sticky Desktop TOC (xl+) */}
        <aside
          aria-label="Mục lục bài viết"
          className="hidden xl:block sticky top-8"
        >
          <div className="rounded-xl border border-[#EAE3DC] bg-white p-4 dark:border-[#2E2926] dark:bg-[#1F1C1A]">
            <div className="flex items-center gap-2 pb-3 border-b border-[#EFEAE5] text-xs font-semibold text-[#5C544E] dark:border-[#2C2724] dark:text-[#B5ACA4]">
              <BookOpen className="h-3.5 w-3.5 text-[#C84B6E] dark:text-[#E87A9A]" aria-hidden="true" />
              <span>Mục lục</span>
            </div>

            <nav className="mt-2.5">
              <ul className="space-y-1">
                {tocItems.map((item) => {
                  const active = activeSectionId === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleTocClick(item)}
                        aria-current={active ? 'location' : undefined}
                        className={`w-full rounded-lg px-2.5 py-2 text-left text-[13px] leading-snug transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B6E] ${
                          active
                            ? 'bg-[#FDF2F5] font-semibold text-[#A93556] dark:bg-[#2F1E25] dark:text-[#F49BB4]'
                            : 'text-[#5C544E] hover:bg-[#F5F1EC] hover:text-[#1F1B18] dark:text-[#A89F98] dark:hover:bg-[#26221F] dark:hover:text-[#F3EFEA]'
                        }`}
                      >
                        {item.title}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        </aside>
      </div>
    </div>
  );
}
