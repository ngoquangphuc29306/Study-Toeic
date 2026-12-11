'use client';

import { Activity, ArrowUpRight, Award, Trophy } from 'lucide-react';
import Image from 'next/image';
import type { LearningActivityData, LearningHallData, LearningPublicCard } from '../communityTypes';

const labels: Record<string, string> = {
  xp: 'Thành tích XP', time: 'Thời gian học', regularity: 'Nhịp học đều đặn',
  level_journey: 'Hành trình tích lũy', streak_rhythm: 'Nhịp học riêng',
  recall: 'Nhớ lại sau khoảng nghỉ', repair: 'Gỡ từng nút thắt',
  weekly_goals: 'Giữ lời với mình', daily_milestones: 'Dấu mốc học tập',
  active_time: 'Thời gian vun đắp', words: 'Từng từ một', synonyms: 'Kết nối nghĩa',
  games: 'Chơi để luyện', toeic: 'Từng câu TOEIC', founder: 'Người đồng hành đầu tiên',
};

function Highlight({ card }: { card: LearningPublicCard }) {
  return <li className="min-w-0 rounded-xl border border-line bg-tint/40 p-3">
    <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-accent-text">{labels[card.group] ?? 'Thành tựu học tập'}</p>
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-accent-text ring-1 ring-accent">
        {card.person.displayName.trim().slice(0, 2).toUpperCase()}
        {card.person.avatarUrl && <Image unoptimized src={card.person.avatarUrl} alt="" width={36} height={36} loading="lazy" onError={event => { event.currentTarget.hidden = true; }} className="absolute inset-0 h-9 w-9 rounded-full object-cover" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-ink">{card.person.displayName}</p>
        <p className="text-xs text-ink-2">{card.milestone !== null ? `${card.milestone.toLocaleString('vi-VN')} ${card.unit}` : card.value !== null ? `${card.value.toLocaleString('vi-VN')} ${card.unit}` : 'Một bước tiến mới'}</p>
      </div>
      <Award aria-hidden="true" className="h-5 w-5 shrink-0 text-no-text" />
    </div>
    <time dateTime={card.achievedAt} className="mt-2 block text-[11px] text-ink-2">{new Date(card.achievedAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</time>
  </li>;
}

export function CommunityHighlights({ hall, activity, errors, onOpen }: {
  hall: LearningHallData | null; activity: LearningActivityData | null;
  errors: { hall: string | null; activity: string | null };
  onOpen: (section: 'hall' | 'activity') => void;
}) {
  // Interleave journeys and leading achievements so both forms of recognition remain visible.
  const honors = hall ? [hall.leaders[0], hall.journeys[0], hall.records[0], ...hall.leaders.slice(1), ...hall.journeys.slice(1)]
    .filter((card): card is LearningPublicCard => Boolean(card)).filter((card, index, all) => all.findIndex(item => item.id === card.id) === index).slice(0, 3) : [];
  return <aside className="min-w-0 space-y-5" aria-label="Điểm nhấn cộng đồng">
    {([
      { section: 'hall', title: 'Đại sảnh danh vọng', icon: Trophy, data: hall, cards: honors, empty: 'Những thành tích và hành trình được công khai sẽ xuất hiện tại đây.' },
      { section: 'activity', title: 'Hoạt động học tập gần đây', icon: Activity, data: activity, cards: activity?.items.slice(0, 5) ?? [], empty: 'Chưa có hoạt động được chia sẻ trong 7 ngày gần đây.' },
    ] as const).map(({ section, title, icon: Icon, data, cards, empty }) => <section key={section} className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-ink"><Icon aria-hidden="true" className={`h-4 w-4 ${section === 'hall' ? 'text-no-text' : 'text-ok-text'}`} />{title}</h2>
      {errors[section] ? <p role="alert" className="text-sm text-rose-fg">Chưa thể tải mục này. Mở mục đầy đủ để thử lại.</p>
        : !data ? <div role="status" className="space-y-2"><span className="sr-only">Đang tải {title}</span><div className="h-24 rounded-xl bg-tint motion-safe:animate-pulse" /><div className="h-24 rounded-xl bg-tint motion-safe:animate-pulse" /></div>
        : cards.length ? <ul className="space-y-2.5">{cards.map(card => <Highlight key={card.id} card={card} />)}</ul>
        : <p className="rounded-xl bg-tint/50 p-3 text-sm leading-relaxed text-ink-2">{empty}</p>}
      <button type="button" onClick={() => onOpen(section)} className="mt-3 flex min-h-11 w-full items-center justify-center gap-1 text-sm font-bold text-accent-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg">{section === 'hall' ? 'Khám phá Đại sảnh' : 'Xem hoạt động'}<ArrowUpRight aria-hidden="true" className="h-4 w-4" /></button>
    </section>)}
  </aside>;
}
