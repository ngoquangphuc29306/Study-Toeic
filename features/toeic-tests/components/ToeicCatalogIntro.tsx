import { ClipboardCheck, Headphones, BookOpen, ShieldCheck } from 'lucide-react';
import { Pip } from '@/components/mascot/Pip';

// Shared static content can paint before the catalog's interactive code/data.
export function ToeicCatalogIntro() {
  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-accent/15 bg-gradient-to-br from-[#FFF2F7] via-[#FCE7F3] to-[#FDE6EE] p-5 shadow-card sm:p-7 dark:from-[#2B1726] dark:via-[#221524] dark:to-[#1B1422]">
      <svg
        aria-hidden="true"
        viewBox="0 0 800 240"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-65 dark:opacity-25"
      >
        <circle cx="690" cy="40" r="90" fill="#FFFFFF" fillOpacity="0.42" />
        <path
          d="M0 205 Q 200 165 420 195 T 800 175 L 800 240 L 0 240 Z"
          fill="#F9A8D4"
          fillOpacity="0.22"
        />
      </svg>

      <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1 text-[11px] font-extrabold text-accent-text shadow-2xs backdrop-blur-xs">
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Đề thi TOEIC chuẩn format IIG
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 sm:block">
            <div className="min-w-0">
              <h1 className="text-2xl font-black tracking-tight text-ink sm:text-4xl">
                Luyện đề thi <span className="text-accent-text">TOEIC</span> thực tế
              </h1>
              <p className="mt-2 max-w-xl text-xs leading-6 text-ink-2 sm:text-sm">
                Tự động lưu tiến độ làm bài trên mọi thiết bị — chọn Thi thử bấm giờ chuẩn IIG hoặc Luyện tập từng Part có giải thích & tra từ tức thì.
              </p>
            </div>
            <Pip
              mood="happy"
              className="h-24 w-20 sm:hidden"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-bold text-ink-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-3 py-1 border border-line/70">
              <Headphones className="size-3.5 text-sky-fg" aria-hidden="true" />
              Listening Part 1–4
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-3 py-1 border border-line/70">
              <BookOpen className="size-3.5 text-violet-fg" aria-hidden="true" />
              Reading Part 5–7
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-3 py-1 border border-line/70">
              <ShieldCheck className="size-3.5 text-ok-text" aria-hidden="true" />
              Lưu bài tự động
            </span>
          </div>
        </div>

        <Pip
          mood="happy"
          className="hidden sm:block sm:h-40 sm:w-32 lg:h-44 lg:w-36"
        />
      </div>
    </section>
  );
}
