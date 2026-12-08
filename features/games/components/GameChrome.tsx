'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar, type NavbarTab } from '@/components/Navbar';
import { getDashboardMetrics } from '@/services/dashboardService';

import { GameNavigationGuard, type GameLeave } from '../hooks/useGameNavigationGuard';

export function GameChrome({ children }: { children: ReactNode }) {
  const router = useRouter();
  const guard = useRef<GameLeave>(null);
  const [destination, setDestination] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streak, setStreak] = useState<number | null>(null);
  const [freezeCount, setFreezeCount] = useState<number | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!destination) previousFocus.current?.focus();
  }, [destination]);
  useEffect(() => {
    let active = true;
    void getDashboardMetrics().then(metrics => {
      if (active) { setStreak(metrics.studyStreak); setFreezeCount(metrics.streakFreezeCount ?? 0); }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  const navigateTo = (href: string) => {
    if (guard.current) {
      previousFocus.current = document.activeElement as HTMLElement;
      setError(null); setDestination(href);
    }
    else router.push(href);
  };
  const navigate = (tab: NavbarTab) => navigateTo(tab === 'games' ? '/app/games' : tab === 'dashboard' ? '/app' : `/app?tab=${tab}`);
  const confirm = async () => {
    if (!destination || leaving) return;
    setLeaving(true);
    try {
      await guard.current?.();
      router.push(destination);
      setDestination(null);
    } catch {
      setError('Chưa rời được ván chơi. Vui lòng thử lại.');
    } finally { setLeaving(false); }
  };
  return <GameNavigationGuard.Provider value={guard}>
    <div inert={Boolean(destination)} className="min-h-screen bg-[#FFF9FA] text-[#493B42]">
      <Navbar activeTab="games" setActiveTab={navigate} onNavigate={navigateTo} currentStreak={streak} streakFreezeCount={freezeCount} />
      {children}
    </div>
    {destination && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="game-leave-title"
        onKeyDown={event => {
          if (event.key === 'Escape' && !leaving) { event.preventDefault(); setDestination(null); }
          if (event.key === 'Tab') {
            const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
            const target = event.shiftKey ? buttons.at(-1) : buttons[0];
            if (document.activeElement === (event.shiftKey ? buttons[0] : buttons.at(-1))) {
              event.preventDefault(); target?.focus();
            }
          }
        }} className="w-full max-w-sm rounded-3xl border border-pink-200 bg-white p-6 shadow-xl">
        <h2 id="game-leave-title" className="text-lg font-bold">Rời game để chuyển trang?</h2>
        <p className="mt-2 text-sm text-[#806576]">Bạn sẽ rời phòng hoặc dừng lượt chơi hiện tại.</p>
        {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button autoFocus disabled={leaving} onClick={() => setDestination(null)} className="rounded-xl border border-pink-200 px-4 py-2">Ở lại</button>
          <button disabled={leaving} onClick={() => void confirm()} className="rounded-xl bg-pink-500 px-4 py-2 font-bold text-white">{leaving ? 'Đang rời…' : 'Rời game'}</button>
        </div>
      </section>
    </div>}
  </GameNavigationGuard.Provider>;
}
