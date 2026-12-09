'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { createPersonalPreviewService, PersonalPreviewAccessError } from '../services/personalPreviewService';
import type { LearningAdjustment, LearningPrivacy, LearningPrivacyPatch } from '../types';
import { PrivacyWorkspace } from './PrivacyWorkspace';

export function LearningPrivacyPreview(props: { userId: string; supportEmail: string | null }) {
  return <PrivacyController key={props.userId} {...props} />;
}
function PrivacyController({ userId, supportEmail }: { userId: string; supportEmail: string | null }) {
  const api = useMemo(() => createPersonalPreviewService(userId), [userId]);
  const router = useRouter();
  const [privacy, setPrivacy] = useState<LearningPrivacy | null>(null);
  const [history, setHistory] = useState<LearningAdjustment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);
  const active = useRef(false); const closed = useRef(false); const sequence = useRef(0);
  const saving = useRef(false);
  const historySequence = useRef(0);
  const close = useCallback(() => { closed.current = true; ++sequence.current; setExpired(true); setPrivacy(null); setHistory(null); }, []);
  const owned = useCallback(() => active.current && !closed.current, []);
  const failed = useCallback((cause: unknown, target: (message: string) => void) => {
    if (!owned()) return;
    if (cause instanceof PersonalPreviewAccessError) close();
    else target(cause instanceof Error ? cause.message : 'Chưa thể tải dữ liệu.');
  }, [close, owned]);
  const load = useCallback(async (signal?: AbortSignal) => {
    if (saving.current || !owned()) return;
    const current = ++sequence.current;
    const historyRead = ++historySequence.current;
    setLoading(true); setError(null); setHistoryError(null);
    await Promise.all([
      api.privacy(signal).then(value => { if (owned() && current === sequence.current) setPrivacy(value); })
        .catch(cause => { if (current === sequence.current) failed(cause, setError); }),
      api.adjustments(signal).then(value => { if (owned() && historyRead === historySequence.current) setHistory(value); })
        .catch(cause => { if (historyRead === historySequence.current) failed(cause, setHistoryError); }),
    ]);
    if (owned() && current === sequence.current) setLoading(false);
  }, [api, failed, owned]);
  useEffect(() => {
    active.current = true; closed.current = false;
    const abort = new AbortController(); const client = createClient();
    const check = (id: string | undefined) => { if (owned() && id !== userId) { abort.abort(); close(); } };
    const { data } = client.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => check(session?.user.id));
    void client.auth.getSession().then(({ data }: { data: { session: Session | null } }) => check(data.session?.user.id)).catch(() => { if (owned()) close(); });
    void load(abort.signal);
    return () => { active.current = false; ++sequence.current; abort.abort(); data.subscription.unsubscribe(); };
  }, [close, load, owned, userId]);
  async function save(patch: LearningPrivacyPatch, version: number) {
    if (!owned()) throw new Error('Tài khoản đã thay đổi.');
    if (saving.current) throw new Error('Đang lưu lựa chọn trước.');
    saving.current = true; ++sequence.current;
    try {
      const saved = await api.setPrivacy(patch, version);
      if (owned()) { ++sequence.current; setPrivacy(saved); setLoading(false); }
    } catch (cause) { failed(cause, setError); throw cause; }
    finally { saving.current = false; }
  }
  return <PrivacyWorkspace privacy={privacy} history={history} loading={loading} error={error} historyError={historyError}
    onSave={save} onReload={() => { if (owned()) void load(); }} onBack={() => router.push('/app/progress')}
    accessExpired={expired} supportEmail={supportEmail} />;
}
