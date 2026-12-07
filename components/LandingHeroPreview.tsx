'use client';

import { useState } from 'react';
import { Check, Headphones, Layers, RotateCw, Swords, Trophy } from 'lucide-react';

type PreviewTab = 'game' | 'srs' | 'exam';

const DEMO_OPTIONS = ['history', 'noise', 'importance', 'schedule'] as const;

export function LandingHeroPreview() {
  const [tab, setTab] = useState<PreviewTab>('game');
  const [pickedGameIdx, setPickedGameIdx] = useState<number | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);

  return (
    <div className="relative">
      {/* Soft Sakura Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-[36px] bg-gradient-to-tr from-[#FBCFE8]/55 via-[#FFE4E6]/35 to-[#E0F2FE]/45 blur-2xl"
      />

      <div className="relative overflow-hidden rounded-[28px] border border-[#FBCFE8] bg-white shadow-[0_24px_64px_rgba(236,72,153,0.14)]">
        {/* Console Header + Interactive Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FCE7F3] bg-[#FFFBFD] px-4 py-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
          </div>

          <div
            role="tablist"
            aria-label="Xem thử tính năng EasyTOEIC"
            className="inline-flex rounded-xl border border-[#FCE7F3] bg-white p-0.5 text-[11px] font-extrabold"
          >
            {(
              [
                { id: 'game', label: '8 Game TOEIC' },
                { id: 'srs', label: 'Flashcard SRS' },
                { id: 'exam', label: 'Luyện đề ETS' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  tab === item.id
                    ? 'bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white shadow-2xs'
                    : 'text-[#7A5969] hover:text-[#493B42]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Console Body */}
        <div className="p-5 sm:p-6">
          {tab === 'game' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#7A5969]">
                <span className="inline-flex items-center gap-1.5 text-[#9D174D]">
                  <Swords className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                  Collocation · Thử chọn đáp án
                </span>
                {pickedGameIdx !== null ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-extrabold ${
                      pickedGameIdx === 3
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {pickedGameIdx === 3 ? '✓ +160 điểm' : '× Thử lại nhé'}
                  </span>
                ) : (
                  <span className="tabular-nums text-[#EC4899]">15s</span>
                )}
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FCE7F3]">
                <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-[#EC4899] to-[#F472B6]" />
              </div>

              <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] px-4 py-4 text-center">
                <p className="text-xl font-black tracking-tight text-[#2D1B24] sm:text-2xl">
                  revise the{' '}
                  {pickedGameIdx !== null ? (
                    <span className="inline-block border-b-2 border-emerald-500 px-1 text-emerald-600">
                      schedule
                    </span>
                  ) : (
                    <span className="inline-block min-w-[76px] border-b-2 border-dashed border-[#EC4899]/70">
                      &nbsp;
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#7A5969]">
                  “điều chỉnh lịch trình”
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {DEMO_OPTIONS.map((opt, idx) => {
                  const revealed = pickedGameIdx !== null;
                  const isCorrect = revealed && idx === 3;
                  const isWrong = revealed && idx === pickedGameIdx && idx !== 3;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPickedGameIdx(idx)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-extrabold transition ${
                        isCorrect
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                          : isWrong
                            ? 'border-rose-400 bg-rose-50 text-rose-600'
                            : 'border-[#FCE7F3] bg-white text-[#2D1B24] hover:border-[#F9A8D4] hover:bg-[#FFF9FB]'
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-black ${
                          isCorrect
                            ? 'bg-emerald-500 text-white'
                            : 'bg-[#FFF1F2] text-[#9D174D]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="flex-1 truncate">{opt}</span>
                      {isCorrect && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-[#FCE7F3] pt-3 text-[11px] font-bold text-[#7A5969]">
                <span className="inline-flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  Tự luyện · So tài · Phòng bạn bè 2–8 người
                </span>
                {pickedGameIdx !== null && (
                  <button
                    type="button"
                    onClick={() => setPickedGameIdx(null)}
                    className="text-[#EC4899] hover:underline"
                  >
                    Chơi lại
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'srs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#7A5969]">
                <span className="inline-flex items-center gap-1.5 text-[#9D174D]">
                  <Layers className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                  Thẻ ghi nhớ SRS · Nhấn để lật
                </span>
                <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-extrabold text-[#9D174D]">
                  Streak 12 ngày
                </span>
              </div>

              <button
                type="button"
                onClick={() => setCardFlipped((f) => !f)}
                className="flex min-h-[156px] w-full flex-col items-center justify-center rounded-2xl border border-[#FBCFE8] bg-gradient-to-b from-[#FFF9FB] to-white px-5 py-6 text-center transition hover:border-[#F472B6]"
              >
                {!cardFlipped ? (
                  <>
                    <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#EC4899]">
                      Part 5 · Business
                    </span>
                    <p className="mt-2.5 text-2xl font-black tracking-tight text-[#2D1B24]">
                      reimburse
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#7A5969]">
                      (v) /ˌriː.ɪmˈbɜːrs/
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-[#EC4899]">
                      <RotateCw className="h-3 w-3" aria-hidden="true" />
                      Chạm để xem nghĩa & ví dụ
                    </span>
                  </>
                ) : (
                  <>
                    <p className="text-lg font-black text-emerald-700">hoàn trả, bồi hoàn chi phí</p>
                    <p className="mt-2 text-xs font-medium text-[#493B42]">
                      “The company will <strong>reimburse</strong> all approved travel expenses.”
                    </p>
                    <span className="mt-3 text-[11px] font-bold text-[#7A5969]">
                      Chạm để lật lại mặt trước
                    </span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-extrabold">
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 py-2 text-rose-700">
                  Again<span className="block text-[10px] font-semibold opacity-80">1 phút</span>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 py-2 text-amber-800">
                  Hard<span className="block text-[10px] font-semibold opacity-80">12 giờ</span>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 py-2 text-emerald-700">
                  Good<span className="block text-[10px] font-semibold opacity-80">3 ngày</span>
                </div>
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 py-2 text-sky-700">
                  Easy<span className="block text-[10px] font-semibold opacity-80">7 ngày</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'exam' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#7A5969]">
                <span className="inline-flex items-center gap-1.5 text-[#9D174D]">
                  <Headphones className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                  Luyện đề ETS · Listening & Reading
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                  Mục tiêu 850+
                </span>
              </div>

              <div className="space-y-2.5 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-4">
                {[
                  { part: 'Part 1–4 · Listening', score: '88%', width: 'w-[88%]', bar: 'from-sky-500 to-cyan-400' },
                  { part: 'Part 5–6 · Grammar & Cloze', score: '92%', width: 'w-[92%]', bar: 'from-[#EC4899] to-[#F472B6]' },
                  { part: 'Part 7 · Reading Comprehension', score: '81%', width: 'w-[81%]', bar: 'from-violet-500 to-fuchsia-500' },
                ].map((row) => (
                  <div key={row.part} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-[#493B42]">
                      <span>{row.part}</span>
                      <span className="tabular-nums text-[#9D174D]">{row.score}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white">
                      <div className={`h-full rounded-full bg-gradient-to-r ${row.bar} ${row.width}`} />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-center text-[11px] font-semibold text-[#7A5969]">
                Tự động chấm điểm, giải thích chi tiết từng câu & lưu thẳng từ mới vào sổ ôn tập.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
