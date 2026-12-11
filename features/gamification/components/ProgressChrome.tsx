'use client';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Navbar, type NavbarTab } from '@/components/Navbar';
import { createClient } from '@/lib/supabase/client';
import { clearNavigationSnapshot } from '../services/navigationSnapshot';
import { ProgressHeader, type ProgressHeaderSummary as Summary } from './progressHeader';

export function ProgressChrome({ userId, children }: { userId: string; children: ReactNode }) {
  const router = useRouter();
  const [summary, setSummary] = useState<Summary>({ currentStreak: null, freezeCount: null });
  const [expired, setExpired] = useState(false);
  const update = useCallback((next: Summary) => setSummary(previous => previous.currentStreak === next.currentStreak
    && previous.freezeCount === next.freezeCount ? previous : next), []);
  const header = useMemo(() => ({ userId, update }), [userId, update]);
  useEffect(() => {
    let active = true;
    const close = () => { if (active) { clearNavigationSnapshot(); setExpired(true); } };
    const auth = createClient().auth;
    const { data } = auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (session?.user.id !== userId) close();
    });
    void auth.getSession().then(({ data: result }: { data: { session: Session | null } }) => {
      if (result.session?.user.id !== userId) close();
    }).catch(close);
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [userId]);
  if (expired) return <section role="status" className="mx-auto max-w-3xl p-6">
    <p>Tài khoản đã thay đổi. Hãy quay lại trang học để tiếp tục.</p>
    <Link href="/app" prefetch={false} className="text-accent-text underline">Về trang học</Link>
  </section>;
  const navigate = (tab: NavbarTab) => router.push(tab === 'games' ? '/app/games' : tab === 'dashboard' ? '/app' : `/app?tab=${tab}`);
  return <ProgressHeader.Provider value={header}>
    <div className="min-h-screen bg-canvas text-ink">
      <Navbar activeTab="progress" localProgressUserId={userId} setActiveTab={navigate} onNavigate={href => router.push(href)}
        trackForegroundTime={false}
        currentStreak={summary.currentStreak} streakFreezeCount={summary.freezeCount}>
        <main className="mx-auto max-w-[1760px] px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">{children}</main>
      </Navbar>
    </div>
  </ProgressHeader.Provider>;
}
