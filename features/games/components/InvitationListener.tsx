'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BellOff, Gamepad2, Moon, X } from 'lucide-react';
import { getGameCatalogEntry } from '../config/gameCatalog';
import {
  getGameInvitePref,
  heartbeatGamePresence,
  inferPresenceActivity,
  pollGameInvitations,
  respondGameInvitation,
  setGameInvitePref,
  type GameInvitationItem,
  type GameInvitePref,
} from '../server/invitations';
import { useAvatarUrls } from '../hooks/useAvatarUrls';
import { PlayerAvatarCircle } from './PlayerAvatarCircle';

const INVITE_KEY = 'easytoeic.game.invitePref';

function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 16);
  }
  return `tab-${Math.random().toString(36).slice(2, 12)}`;
}

export function InvitationListener() {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [pref, setPref] = useState<GameInvitePref>('quiet');
  const [activeInvite, setActiveInvite] = useState<GameInvitationItem | null>(null);
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tabIdRef = useRef<string | null>(null);
  const { resolve: resolveAvatarUrl, markFailed: markAvatarFailed } = useAvatarUrls([
    activeInvite?.inviterAvatarPath,
  ]);

  // Detect authenticated session lightly (only runs once + listens to auth state change)
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    void import('@/lib/supabase/client')
      .then(async ({ createClient }) => {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active) return;
        const isAuthed = Boolean(session?.user);
        setSignedIn(isAuthed);
        if (isAuthed) {
          const saved = await getGameInvitePref();
          if (active) setPref(saved);
        }
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event: unknown, nextSession: { user?: unknown } | null) => {
          const nextAuthed = Boolean(nextSession?.user);
          setSignedIn(nextAuthed);
          if (!nextAuthed) {
            setActiveInvite(null);
          }
        });
        unsubscribe = () => subscription.unsubscribe();
      })
      .catch(() => undefined);

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  // Heartbeat presence every 25s while signed in (exam > practice > game > idle)
  useEffect(() => {
    if (!signedIn) return;
    if (!tabIdRef.current) tabIdRef.current = createTabId();
    const tabId = tabIdRef.current;
    const activity = inferPresenceActivity(pathname);

    const beat = () => {
      if (document.visibilityState === 'hidden') return;
      void heartbeatGamePresence(tabId, activity).catch(() => undefined);
    };
    beat();
    const id = window.setInterval(beat, 25_000);
    document.addEventListener('visibilitychange', beat);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', beat);
    };
  }, [pathname, signedIn]);

  // Poll invitations every 5s ONLY when signed in, pref !== 'off', and not in exam/blocked activity
  useEffect(() => {
    if (!signedIn || pref === 'off') return;
    const activity = inferPresenceActivity(pathname);
    if (activity === 'exam' || (pref === 'quiet' && (activity === 'practice' || activity === 'game'))) {
      return;
    }

    let cancelled = false;
    const check = async () => {
      if (document.visibilityState === 'hidden') return;
      const list = await pollGameInvitations();
      if (cancelled) return;
      const first = list[0] ?? null;
      setActiveInvite((prev) => {
        if (!first) return null;
        if (prev?.id === first.id) return prev;
        setError(null);
        return first;
      });
    };

    const timer = window.setInterval(() => {
      void check();
    }, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pathname, pref, signedIn]);

  // Auto-dismiss expired invitation after its 20s TTL
  useEffect(() => {
    if (!activeInvite) return;
    const remainMs = Math.max(
      0,
      Date.parse(activeInvite.expiresAt) - Date.parse(activeInvite.serverTime),
    );
    const id = window.setTimeout(() => {
      setActiveInvite((cur) => (cur?.id === activeInvite.id ? null : cur));
    }, Math.min(20_000, remainMs || 20_000));
    return () => window.clearTimeout(id);
  }, [activeInvite]);

  const handleRespond = useCallback(
    async (accept: boolean) => {
      if (!activeInvite || responding) return;
      setResponding(true);
      setError(null);
      try {
        const res = await respondGameInvitation(activeInvite.id, accept);
        setActiveInvite(null);
        if (res.accepted) {
          if (res.mode === 'friends' && res.code) {
            router.push(`/app/games/room/${res.code}`);
          } else if (res.kind && res.length) {
            router.push(`/app/games/match/${res.kind}?length=${res.length}`);
          }
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Lời mời không còn hiệu lực.');
      } finally {
        setResponding(false);
      }
    },
    [activeInvite, responding, router],
  );

  const handleQuickPref = async (nextPref: GameInvitePref) => {
    setPref(nextPref);
    setActiveInvite(null);
    try {
      window.localStorage.setItem(INVITE_KEY, nextPref);
    } catch {
      // Ignore storage error
    }
    await setGameInvitePref(nextPref).catch(() => undefined);
  };

  if (!signedIn || !activeInvite || pref === 'off') return null;

  const game = getGameCatalogEntry(activeInvite.kind);

  return (
    <aside
      role="dialog"
      aria-label="Lời mời chơi Game"
      className="fixed right-4 top-4 z-50 w-[min(calc(100%-2rem),340px)] rounded-3xl border border-line bg-surface p-4 shadow-[0_14px_38px_rgba(236,72,153,0.18)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <PlayerAvatarCircle
            avatarUrl={resolveAvatarUrl(activeInvite.inviterAvatarPath)}
            displayName={activeInvite.inviterName}
            sizeClassName="h-9 w-9 text-xs"
            fallbackClassName="bg-accent"
            onImgError={() => markAvatarFailed(activeInvite.inviterAvatarPath)}
          />
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-ink">
              <span className="text-accent-text">{activeInvite.inviterName}</span> đang mời bạn chơi{' '}
              {game.title}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-ink-2">
              {activeInvite.length} {game.unitLabel} ·{' '}
              {activeInvite.mode === 'friends' ? 'Phòng bạn bè' : 'So tài nhanh'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleRespond(false)}
          aria-label="Đóng lời mời"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-tint hover:text-accent-text"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-[11px] font-bold text-rose-fg">
          {error}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={responding}
          onClick={() => void handleRespond(true)}
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-extrabold text-on-accent shadow-xs hover:bg-accent disabled:opacity-55"
        >
          <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
          Vào chơi
        </button>
        <button
          type="button"
          disabled={responding}
          onClick={() => void handleRespond(false)}
          className="inline-flex min-h-9 items-center justify-center rounded-xl border border-line bg-canvas-2 px-3 text-xs font-bold text-ink-2 hover:bg-tint"
        >
          Để sau
        </button>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2 text-[10px] font-bold text-ink-3">
        <button
          type="button"
          onClick={() => void handleQuickPref('quiet')}
          className="inline-flex items-center gap-1 hover:text-accent-text"
        >
          <Moon className="h-3 w-3" aria-hidden="true" />
          Không làm phiền khi luyện
        </button>
        <button
          type="button"
          onClick={() => void handleQuickPref('off')}
          className="inline-flex items-center gap-1 hover:text-rose-fg"
        >
          <BellOff className="h-3 w-3" aria-hidden="true" />
          Tắt mọi lời mời
        </button>
      </div>
    </aside>
  );
}
