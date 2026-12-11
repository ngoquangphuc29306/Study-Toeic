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
        className="pointer-events-none absolute -inset-4 rounded-[36px] bg-[radial-gradient(ellipse,#FBCFE88C,transparent_70%)]"
      />

      <div className="relative overflow-hidden rounded-[28px] border border-line bg-surface shadow-[0_24px_64px_rgba(236,72,153,0.14)]">
        {/* Console Header + Interactive Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-fg" />
            <span className="h-2.5 w-2.5 rounded-full bg-no-dot" />
            <span className="h-2.5 w-2.5 rounded-full bg-ok-dot" />
          </div>

          <div
            role="tablist"
            aria-label="Xem thử tính năng EasyTOEIC"
            className="inline-flex rounded-xl border border-line bg-surface p-0.5 text-[11px] font-extrabold"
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
                    ? 'bg-accent text-on-accent shadow-2xs'
                    : 'text-ink-2 hover:text-ink'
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
              <div className="flex items-center justify-between text-xs font-bold text-ink-2">
                <span className="inline-flex items-center gap-1.5 text-accent-text">
                  <Swords className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                  Collocation · Thử chọn đáp án
                </span>
                {pickedGameIdx !== null ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-extrabold ${
                      pickedGameIdx === 3
                        ? 'bg-ok-bg text-ok-text'
                        : 'bg-rose-bg text-rose-fg'
                    }`}
                  >
                    {pickedGameIdx === 3 ? '✓ +160 điểm' : '× Thử lại nhé'}
                  </span>
                ) : (
                  <span className="tabular-nums text-accent-text">15s</span>
                )}
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-tint">
                <div className="h-full w-3/4 rounded-full bg-accent" />
              </div>

              <div className="rounded-2xl border border-line bg-canvas-2 px-4 py-4 text-center">
                <p className="text-xl font-black tracking-tight text-ink sm:text-2xl">
                  revise the{' '}
                  {pickedGameIdx !== null ? (
                    <span className="inline-block border-b-2 border-ok-text px-1 text-ok-text">
                      schedule
                    </span>
                  ) : (
                    <span className="inline-block min-w-[76px] border-b-2 border-dashed border-accent/70">
                      &nbsp;
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs font-semibold text-ink-2">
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
                          ? 'border-ok-text bg-ok-bg text-ok-text'
                          : isWrong
                            ? 'border-rose-fg bg-rose-bg text-rose-fg'
                            : 'border-line bg-surface text-ink hover:border-accent/50 hover:bg-canvas-2'
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-black ${
                          isCorrect
                            ? 'bg-ok-dot text-on-accent'
                            : 'bg-tint text-accent-text'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="flex-1 truncate">{opt}</span>
                      {isCorrect && <Check className="h-3.5 w-3.5 text-ok-text" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-line pt-3 text-[11px] font-bold text-ink-2">
                <span className="inline-flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5 text-no-text" aria-hidden="true" />
                  Tự luyện · So tài · Phòng bạn bè 2–8 người
                </span>
                {pickedGameIdx !== null && (
                  <button
                    type="button"
                    onClick={() => setPickedGameIdx(null)}
                    className="text-accent-text hover:underline"
                  >
                    Chơi lại
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'srs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-ink-2">
                <span className="inline-flex items-center gap-1.5 text-accent-text">
                  <Layers className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                  Thẻ ghi nhớ SRS · Nhấn để lật
                </span>
                <span className="rounded-full bg-tint px-2.5 py-0.5 text-[11px] font-extrabold text-accent-text">
                  Streak 12 ngày
                </span>
              </div>

              <button
                type="button"
                onClick={() => setCardFlipped((f) => !f)}
                className="flex min-h-[156px] w-full flex-col items-center justify-center rounded-2xl border border-line bg-gradient-to-b from-canvas-2 to-white px-5 py-6 text-center transition hover:border-accent"
              >
                {!cardFlipped ? (
                  <>
                    <span className="rounded-full bg-tint px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-accent-text">
                      Part 5 · Business
                    </span>
                    <p className="mt-2.5 text-2xl font-black tracking-tight text-ink">
                      reimburse
                    </p>
                    <p className="mt-1 text-xs font-semibold text-ink-2">
                      (v) /ˌriː.ɪmˈbɜːrs/
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-accent-text">
                      <RotateCw className="h-3 w-3" aria-hidden="true" />
                      Chạm để xem nghĩa & ví dụ
                    </span>
                  </>
                ) : (
                  <>
                    <p className="text-lg font-black text-ok-text">hoàn trả, bồi hoàn chi phí</p>
                    <p className="mt-2 text-xs font-medium text-ink">
                      “The company will <strong>reimburse</strong> all approved travel expenses.”
                    </p>
                    <span className="mt-3 text-[11px] font-bold text-ink-2">
                      Chạm để lật lại mặt trước
                    </span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-extrabold">
                <div className="rounded-xl border border-rose-fg/30 bg-rose-bg/70 py-2 text-rose-fg">
                  Again<span className="block text-[10px] font-semibold opacity-80">1 phút</span>
                </div>
                <div className="rounded-xl border border-no-text/30 bg-no-bg/70 py-2 text-no-text">
                  Hard<span className="block text-[10px] font-semibold opacity-80">12 giờ</span>
                </div>
                <div className="rounded-xl border border-ok-text/30 bg-ok-bg/70 py-2 text-ok-text">
                  Good<span className="block text-[10px] font-semibold opacity-80">3 ngày</span>
                </div>
                <div className="rounded-xl border border-sky-fg/30 bg-sky-bg/70 py-2 text-sky-fg">
                  Easy<span className="block text-[10px] font-semibold opacity-80">7 ngày</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'exam' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-ink-2">
                <span className="inline-flex items-center gap-1.5 text-accent-text">
                  <Headphones className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                  Luyện đề ETS · Listening & Reading
                </span>
                <span className="rounded-full bg-ok-bg px-2.5 py-0.5 text-[11px] font-extrabold text-ok-text">
                  Mục tiêu 850+
                </span>
              </div>

              <div className="space-y-2.5 rounded-2xl border border-line bg-canvas-2 p-4">
                {[
                  { part: 'Part 1–4 · Listening', score: '88%', width: 'w-[88%]', bar: 'from-sky-fg to-sky-fg' },
                  { part: 'Part 5–6 · Grammar & Cloze', score: '92%', width: 'w-[92%]', bar: 'from-accent to-accent' },
                  { part: 'Part 7 · Reading Comprehension', score: '81%', width: 'w-[81%]', bar: 'from-violet-fg to-violet-fg' },
                ].map((row) => (
                  <div key={row.part} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-ink">
                      <span>{row.part}</span>
                      <span className="tabular-nums text-accent-text">{row.score}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                      <div className={`h-full rounded-full bg-gradient-to-r ${row.bar} ${row.width}`} />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-center text-[11px] font-semibold text-ink-2">
                Tự động chấm điểm, giải thích chi tiết từng câu & lưu thẳng từ mới vào sổ ôn tập.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
