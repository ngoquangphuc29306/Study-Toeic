'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

type Access = { ownerId: string | null; enabled: boolean; ready: boolean };
const disabled: Access = { ownerId: null, enabled: false, ready: false };
const LearningRollout = createContext<Access>(disabled);

/** One admission request per signed-in owner; this never grants database privileges. */
export function LearningRolloutProvider({ children }: { children: ReactNode }) {
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [access, setAccess] = useState<Access>(disabled);
  const [attempt, setAttempt] = useState(0);
  const identity = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    let version = 0;
    const accept = (next: string | null) => {
      if (!active) return;
      if (identity.current !== next) setAccess(disabled);
      identity.current = next;
      setOwnerId(next);
    };
    const auth = createClient().auth;
    const { data } = auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      version += 1;
      accept(session?.user.id ?? null);
    });
    const initialVersion = version;
    void auth.getSession().then(({ data: current }: { data: { session: Session | null } }) => {
      if (version === initialVersion) accept(current.session?.user.id ?? null);
    }).catch(() => { if (version === initialVersion) accept(null); });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!ownerId || access.ready) return;
    const retry = () => setAttempt(previous => previous + 1);
    window.addEventListener('online', retry);
    window.addEventListener('focus', retry);
    return () => { window.removeEventListener('online', retry); window.removeEventListener('focus', retry); };
  }, [ownerId, access.ready]);
  useEffect(() => {
    if (!ownerId) return;
    const controller = new AbortController();
    void fetch(`/api/gamification/personal?owner=${encodeURIComponent(ownerId)}&view=access`, {
      cache: 'no-store', priority: 'low', signal: controller.signal,
    }).then(async response => {
      const result = response.ok ? await response.json() : null;
      if (!controller.signal.aborted) setAccess({ ownerId,
        enabled: result?.ownerId === ownerId && result?.data?.enabled === true, ready: response.status < 500 });
    }).catch(() => {
      if (!controller.signal.aborted) setAccess({ ownerId, enabled: false, ready: false });
    });
    return () => controller.abort();
  }, [ownerId, attempt]);
  const value = ownerId && access.ownerId === ownerId ? access : { ...disabled, ownerId };
  return <LearningRollout.Provider value={value}>{children}</LearningRollout.Provider>;
}

export function useLearningRollout(ownerId?: string | null) {
  const access = useContext(LearningRollout);
  return { ...access, enabled: access.enabled && (ownerId === undefined || ownerId === access.ownerId) };
}
