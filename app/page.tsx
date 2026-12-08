import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Gamepad2,
  Layers,
  Shuffle,
  Trophy,
  Users,
} from 'lucide-react';
import { LandingHeroPreview } from '@/components/LandingHeroPreview';

const PILLARS = [
  {
    icon: Gamepad2,
    tag: 'Mới · 8 trò chơi',
    title: 'Khu Game TOEIC phản xạ',
    desc: 'Luyện phản xạ qua Trắc nghiệm, Nối từ, Word Blast, Mưa từ, Collocation, Ngữ pháp, Xây câu và Nghe chép — hỗ trợ Tự luyện, So tài và Phòng bạn bè 2–8 người.',
    accent: 'bg-[#FFF1F2] text-[#EC4899] border-[#FBCFE8]',
  },
  {
    icon: ClipboardCheck,
    tag: 'Chuẩn ETS',
    title: 'Luyện đề & Thi thử đủ 7 Part',
    desc: 'Làm bài từng Part hoặc thi bấm giờ như phòng thi thật, nghe chép lại từng câu khó, đánh dấu câu phân vân và xem giải thích chi tiết sau khi nộp.',
    accent: 'bg-sky-50 text-sky-600 border-sky-200',
  },
  {
    icon: Layers,
    tag: 'Spaced Repetition',
    title: 'Flashcards SRS nhớ sâu lâu dài',
    desc: 'Chấm 4 mức Again / Hard / Good / Easy để thuật toán tự lên lịch nhắc ôn đúng điểm rơi trí nhớ, kèm theo dõi streak mỗi ngày.',
    accent: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  },
  {
    icon: Shuffle,
    tag: 'Kho cá nhân',
    title: 'Từ đồng nghĩa & Sổ từ vựng riêng',
    desc: 'Phân loại từ vựng theo Collection và Topic, nhập nhanh từ Excel, luyện cụm từ đồng nghĩa hay bẫy trong đề thi TOEIC.',
    accent: 'bg-amber-50 text-amber-600 border-amber-200',
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Lưu & phân loại',
    desc: 'Gom từ vựng theo chủ đề TOEIC hoặc lưu trực tiếp khi làm đề.',
  },
  {
    step: '02',
    title: 'Ôn Flashcard SRS',
    desc: 'Nhắc lại đúng thời điểm giúp nhớ lâu mà không cần nhồi nhét.',
  },
  {
    step: '03',
    title: 'Tăng tốc bằng 8 Game',
    desc: 'Luyện phản xạ nghĩa, ngữ pháp, nghe chép và đua top bảng tuần.',
  },
  {
    step: '04',
    title: 'Thực chiến đề ETS',
    desc: 'Làm đề bấm giờ 7 Part và xem phân tích điểm yếu rõ ràng.',
  },
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#FFFBFD] text-[#2D1B24]">
      {/* Sticky Minimal Navigation */}
      <header className="sticky top-0 z-40 w-full border-b border-[#FCE7F3] bg-white/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#FBCFE8] bg-[#FFF1F2] shadow-2xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="EasyTOEIC" width={20} height={20} className="object-contain" />
            </div>
            <span className="text-lg font-black tracking-tight text-[#2D1B24]">
              Easy<span className="text-[#EC4899]">TOEIC</span>
            </span>
          </Link>

          <nav aria-label="Điều hướng trang chủ" className="hidden items-center gap-7 text-xs font-bold text-[#7A5969] md:flex">
            <a href="#tinh-nang" className="transition hover:text-[#EC4899]">
              Tính năng
            </a>
            <a href="#lo-trinh" className="transition hover:text-[#EC4899]">
              Lộ trình học
            </a>
            <a href="#game-toeic" className="transition hover:text-[#EC4899]">
              Khu Game TOEIC
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-xl px-3.5 py-2 text-xs font-extrabold text-[#493B42] transition hover:bg-[#FFF1F2] hover:text-[#9D174D]"
            >
              Đăng nhập
            </Link>
            <Link
              href="/signup"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-4 text-xs font-extrabold text-white shadow-xs transition hover:from-[#DB2777] hover:to-[#EC4899]"
            >
              Bắt đầu miễn phí
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Split Hero with Interactive Product Console (adapted from ThinkUI Aether & HyperUI references) */}
      <section className="relative overflow-hidden border-b border-[#FCE7F3] bg-gradient-to-b from-[#FFF7FA] via-[#FFFBFD] to-white px-4 pb-20 pt-14 sm:px-6 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Left Copy & Conversion */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FBCFE8] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#9D174D] shadow-2xs">
              {/* Animated SMIL Star — Meteocons (MIT, via ThinkUI MCP) */}
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 512 512"
                className="shrink-0"
              >
                <path
                  fill="none"
                  stroke="#EC4899"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="28"
                  d="m105.7 263.5l107.5 29.9a7.9 7.9 0 0 1 5.4 5.4l29.9 107.5a7.8 7.8 0 0 0 15 0l29.9-107.5a7.9 7.9 0 0 1 5.4-5.4l107.5-29.9a7.8 7.8 0 0 0 0-15l-107.5-29.9a7.9 7.9 0 0 1-5.4-5.4l-29.9-107.5a7.8 7.8 0 0 0-15 0l-29.9 107.5a7.9 7.9 0 0 1-5.4 5.4l-107.5 29.9a7.8 7.8 0 0 0 0 15Z"
                >
                  <animateTransform
                    additive="sum"
                    attributeName="transform"
                    calcMode="spline"
                    dur="6s"
                    keySplines=".42, 0, .58, 1; .42, 0, .58, 1"
                    repeatCount="indefinite"
                    type="rotate"
                    values="-15 256 256; 15 256 256; -15 256 256"
                  />
                </path>
              </svg>
              <span>Spaced Repetition · Đề ETS 7 Part · 8 Game phản xạ</span>
            </div>

            <h1 className="text-4xl font-black leading-[1.12] tracking-tight text-[#2D1B24] sm:text-5xl lg:text-[54px]">
              Luyện TOEIC có hệ thống,{' '}
              <span className="bg-gradient-to-r from-[#EC4899] to-[#F43F5E] bg-clip-text text-transparent">
                nhớ lâu & phản xạ nhanh
              </span>{' '}
              mỗi ngày.
            </h1>

            <p className="max-w-xl text-base font-medium leading-relaxed text-[#6B5560] sm:text-lg">
              Gộp gọn Flashcards SRS, luyện đề ETS bấm giờ và Khu Game TOEIC 8 trò chơi trong một không gian sạch sẽ — giúp bạn duy trì thói quen học mà không nhàm chán.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Link
                href="/signup"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-7 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(236,72,153,0.3)] transition hover:from-[#DB2777] hover:to-[#EC4899]"
              >
                {/* Animated SMIL Play — Material Line Icons / line-md (MIT, via ThinkUI MCP) */}
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                >
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeDasharray="38"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.4"
                    d="M8 6l10 6l-10 6Z"
                  >
                    <animate
                      fill="freeze"
                      attributeName="stroke-dashoffset"
                      dur="0.5s"
                      values="38;0"
                    />
                  </path>
                </svg>
                <span>Bắt đầu học miễn phí</span>
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-[#FBCFE8] bg-white px-7 text-sm font-extrabold text-[#9D174D] transition hover:border-[#F472B6] hover:bg-[#FFF1F2]"
              >
                Đã có tài khoản · Đăng nhập
              </Link>
            </div>

            {/* Vertical-Rule Stat Strip (adapted from ThinkUI Aether pattern) */}
            <div className="grid grid-cols-3 divide-x divide-[#FCE7F3] border-t border-[#FCE7F3] pt-6">
              <div className="pr-4">
                <p className="text-2xl font-black tabular-nums text-[#2D1B24]">8 trò</p>
                <p className="mt-0.5 text-xs font-semibold text-[#7A5969]">Game phản xạ TOEIC</p>
              </div>
              <div className="px-4">
                <p className="text-2xl font-black tabular-nums text-[#2D1B24]">7 Part</p>
                <p className="mt-0.5 text-xs font-semibold text-[#7A5969]">Luyện & thi chuẩn ETS</p>
              </div>
              <div className="pl-4">
                <p className="text-2xl font-black tabular-nums text-[#2D1B24]">2–8 bạn</p>
                <p className="mt-0.5 text-xs font-semibold text-[#7A5969]">Phòng đấu & đua top tuần</p>
              </div>
            </div>
          </div>

          {/* Right Live Interactive Product Preview */}
          <LandingHeroPreview />
        </div>
      </section>

      {/* 4 Core Pillars Feature Grid (adapted from ThinkUI HyperUI Feature Grid) */}
      <section id="tinh-nang" className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#EC4899]">
              Hệ sinh thái học tập
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-[#2D1B24] sm:text-4xl">
              Mọi công cụ bạn cần để tăng điểm TOEIC thực sự
            </h2>
            <p className="mt-3 text-sm font-medium leading-relaxed text-[#6B5560] sm:text-base">
              Không còn phải nhảy qua lại giữa nhiều app rời rạc — từ vựng bạn lưu từ đề thi tự động đi vào Flashcards và cả các ván Game ôn phản xạ.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="group rounded-3xl border border-[#FCE7F3] bg-white p-6 shadow-[0_6px_20px_rgba(236,72,153,0.05)] transition hover:-translate-y-0.5 hover:border-[#F9A8D4] hover:shadow-[0_14px_30px_rgba(236,72,153,0.11)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border ${item.accent}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-[#FFF9FB] px-3 py-1 text-[11px] font-extrabold text-[#9D174D]">
                      {item.tag}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-black text-[#2D1B24]">{item.title}</h3>
                  <p className="mt-2 text-sm font-medium leading-relaxed text-[#6B5560]">
                    {item.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Highlight Strip: Game TOEIC Arena */}
      <section
        id="game-toeic"
        className="landing-deferred border-y border-[#FCE7F3] bg-[#FFF7FA] px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1fr_1.15fr]">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-white px-3 py-1 text-xs font-extrabold text-[#EC4899]">
              <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              Chơi là ôn · Bảng xếp hạng tuần
            </span>
            <h2 className="text-3xl font-black tracking-tight text-[#2D1B24]">
              8 trò chơi TOEIC — chơi một mình hoặc rủ bạn bè cùng đấu
            </h2>
            <p className="text-sm font-medium leading-relaxed text-[#6B5560]">
              Mỗi ván chỉ mất 2–5 phút nhưng giúp bạn rèn phản xạ mặt chữ, collocation, ngữ pháp Part 5 và nghe chép cực nhanh. Tạo phòng mã 6 ký tự hoặc quét QR để đấu cùng tối đa 8 người.
            </p>
            <ul className="space-y-2 pt-1 text-xs font-bold text-[#493B42]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                Tự chọn nguồn câu hỏi: kho chung ETS hoặc chính bộ từ vựng của bạn
              </li>
              <li className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                Ghép đối thủ tự động hoặc tạo phòng bạn bè kèm chat sảnh chờ
              </li>
              <li className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-sky-500" aria-hidden="true" />
                Lưu lịch sử chơi riêng biệt và cho ôn lại ngay các câu vừa làm sai
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { name: 'Ngữ pháp', desc: 'Điền chỗ trống Part 5' },
              { name: 'Nghe chép', desc: 'Nghe audio & gõ câu' },
              { name: 'Word Blast', desc: 'Bắn trúng từ đang rơi' },
              { name: 'Trắc nghiệm', desc: 'Chọn nghĩa siêu tốc' },
              { name: 'Mưa từ', desc: 'Gõ từ trước khi chạm đất' },
              { name: 'Nối từ', desc: 'Ghép 4 cặp từ – nghĩa' },
              { name: 'Collocation', desc: 'Điền chữ trọn cụm' },
              { name: 'Xây câu', desc: 'Xếp mảnh thành câu chuẩn' },
            ].map((g) => (
              <div
                key={g.name}
                className="rounded-2xl border border-[#FBCFE8] bg-white p-3.5 shadow-2xs"
              >
                <p className="text-xs font-black text-[#2D1B24]">{g.name}</p>
                <p className="mt-1 text-[11px] font-medium text-[#7A5969]">{g.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Step Learning Loop Strip (adapted from ThinkUI numbered process strip) */}
      <section id="lo-trinh" className="landing-deferred px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#EC4899]">
              Quy trình 4 bước
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-[#2D1B24]">
              Vòng lặp học TOEIC gọn nhẹ mỗi ngày 15 phút
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-3xl border border-[#FCE7F3] bg-white p-5 shadow-2xs"
              >
                <span className="font-mono text-xs font-black text-[#EC4899]">{item.step}</span>
                <h3 className="mt-2 text-base font-black text-[#2D1B24]">{item.title}</h3>
                <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#6B5560]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Compact High-Contrast Final CTA Banner (adapted from ThinkUI HyperUI Dark CTA Banner) */}
      <section className="landing-deferred px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col items-start justify-between gap-6 rounded-[32px] bg-[#2D1B24] px-6 py-10 text-white shadow-[0_20px_50px_rgba(45,27,36,0.22)] sm:px-10 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                Sẵn sàng chinh phục mục tiêu TOEIC của bạn?
              </h2>
              <p className="mt-2 text-sm font-medium text-pink-100/80">
                Tạo tài khoản miễn phí trong 30 giây — mở khoá ngay Flashcards SRS, luyện đề ETS và 8 trò chơi TOEIC.
              </p>
            </div>
            <Link
              href="/signup"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-6 text-sm font-extrabold text-[#2D1B24] shadow-sm transition hover:bg-[#FFF1F2]"
            >
              Bắt đầu miễn phí
              <ArrowRight className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="border-t border-[#FCE7F3] bg-white px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2">
            <span className="font-black text-base text-[#2D1B24]">
              Easy<span className="text-[#EC4899]">TOEIC</span>
            </span>
            <span className="text-xs text-[#9B8591]">· Nền tảng học từ vựng, luyện đề & Game TOEIC</span>
          </div>
          <p className="text-xs font-medium text-[#9B8591]">
            © {new Date().getFullYear()} EasyTOEIC. Xây dựng để giúp bạn chinh phục TOEIC mỗi ngày.
          </p>
        </div>
      </footer>
    </div>
  );
}
