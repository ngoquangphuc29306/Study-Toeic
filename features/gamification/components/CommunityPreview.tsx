'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/contexts/ToastContext';
import { createCommunityService } from '../services/communityService';
import { PersonalPreviewAccessError } from '../services/personalPreviewService';
import type { CommunitySection, LearningPublicCard, LearningSharePreviewData, RankingCriterion } from '../communityTypes';
import type { ProgressPeriod } from '../types';
import { CommunityWorkspace, type CommunityWorkspaceProps } from './CommunityWorkspace';

type Data = Pick<CommunityWorkspaceProps, 'leaderboard' | 'hall' | 'activity' | 'profile' | 'sources'>;
const emptyData: Data = { leaderboard: null, hall: null, activity: null, profile: null, sources: null };
const emptyErrors: CommunityWorkspaceProps['errors'] = { leaderboard: null, hall: null, activity: null, profile: null, sources: null, share: null };
const unique = <T extends { id: string }>(items: T[]) => [...new Map(items.map(item => [item.id, item])).values()];
export function CommunityPreview({ userId, shareReference = null }: { userId: string; shareReference?: string | null }) {
  return <CommunityController key={`${userId}:${shareReference}`} userId={userId} shareReference={shareReference} />;
}
function CommunityController({ userId, shareReference }: { userId: string; shareReference: string | null }) {
  const api = useMemo(() => createCommunityService(userId), [userId]);
  const router = useRouter(); const { showToast } = useToast();
  const [section, setSection] = useState<CommunitySection>(shareReference ? 'activity' : 'leaderboard');
  const [criterion, setCriterion] = useState<RankingCriterion>('xp');
  const [period, setPeriod] = useState<ProgressPeriod>('week');
  const [hallGroup, setHallGroup] = useState('all');
  const [surface, setSurface] = useState<'feed' | 'hall'>('feed');
  const [data, setData] = useState<Data>(emptyData);
  const [sharePreview, setSharePreview] = useState<LearningSharePreviewData | null>(null);
  const [errors, setErrors] = useState(emptyErrors);
  const [loading, setLoading] = useState(true);
  const [accessExpired, setExpired] = useState(false);
  const active = useRef(false), expired = useRef(false), epoch = useRef(0), sequence = useRef(0), previewSequence = useRef(0);
  const readAbort = useRef<AbortController | null>(null), busy = useRef(false);
  const current = useRef({ section, criterion, period, hallGroup, surface, data });
  useLayoutEffect(() => { current.current = { section, criterion, period, hallGroup, surface, data }; });
  const owned = useCallback((token: number) => active.current && !expired.current && token === epoch.current, []);
  const expire = useCallback(() => {
    expired.current = true; epoch.current++; readAbort.current?.abort();
    setExpired(true); setData(emptyData); setSharePreview(null); setErrors(emptyErrors); setLoading(false);
  }, []);
  const report = useCallback((error: unknown, field: keyof typeof emptyErrors, token: number) => {
    if (!owned(token)) return;
    if (error instanceof PersonalPreviewAccessError) { expire(); return; }
    if (error instanceof Error && error.name === 'AbortError') return;
    setErrors(previous => ({ ...previous, [field]: error instanceof Error ? error.message : 'Chưa thể tải dữ liệu.' }));
  }, [expire, owned]);
  const load = useCallback(async (more = false) => {
    const token = epoch.current;
    if (!owned(token)) return;
    const selection = current.current, field = selection.section === 'share' ? 'sources' : selection.section;
    const previous = selection.data;
    const cursor = more && field !== 'profile' ? previous[field]?.nextCursor : null;
    if (more && !cursor) return;
    const request = ++sequence.current;
    readAbort.current?.abort(); const abort = new AbortController(); readAbort.current = abort;
    setLoading(true); setErrors(e => ({ ...e, [field]: null }));
    if (!more) setData(previous => field === 'leaderboard' ? { ...previous, leaderboard: null } : emptyData);
    try {
      let patch: Partial<Data>;
      if (field === 'leaderboard') {
        const page = await api.leaderboard(selection.criterion, selection.period, more ? previous.leaderboard?.generation : undefined, cursor ?? '0', abort.signal);
        if (more && previous.leaderboard && (page.status !== 'ready' || page.generation !== previous.leaderboard.generation)) {
          patch = { leaderboard: { ...page, status: 'updating', top: [], entries: [], nearby: [], me: null, nextCursor: null } };
        } else patch = { leaderboard: more && previous.leaderboard ? { ...page, entries: [...new Map([...previous.leaderboard.entries, ...page.entries].map(item => [item.entryId, item])).values()] } : page };
      } else if (field === 'hall') {
        const page = await api.hall(selection.period, selection.hallGroup, cursor ?? '0', abort.signal);
        patch = { hall: more && previous.hall ? { ...page, leaders: unique([...previous.hall.leaders, ...page.leaders]),
          journeys: unique([...previous.hall.journeys, ...page.journeys]), records: unique([...previous.hall.records, ...page.records]) } : page };
      } else if (field === 'activity') {
        const page = shareReference ? { asOf: new Date().toISOString(), items: [await api.share(shareReference, abort.signal)], nextCursor: null }
          : await api.activity(cursor ?? '0', abort.signal);
        patch = { activity: more && previous.activity ? { ...page, items: unique([...previous.activity.items, ...page.items]) } : page };
      } else if (field === 'sources') {
        const page = await api.sources(selection.surface, cursor ?? '0', abort.signal);
        patch = { sources: more && previous.sources ? { ...page, items: [...new Map([...previous.sources.items, ...page.items].map(item => [`${item.sourceKind}:${item.sourceRef}`, item])).values()] } : page };
      } else patch = { profile: await api.profile(abort.signal) };
      if (owned(token) && request === sequence.current) setData(old => ({ ...old, ...patch }));
    } catch (error) { if (request === sequence.current) report(error, field, token); }
    finally { if (owned(token) && request === sequence.current) setLoading(false); }
  }, [api, owned, report, shareReference]);
  useEffect(() => {
    active.current = true; expired.current = false; const token = ++epoch.current;
    const auth = createClient().auth;
    const { data: listener } = auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (owned(token) && session?.user.id !== userId) expire();
    });
    void auth.getSession().then(({ data: result }: { data: { session: Session | null } }) => { if (owned(token) && result.session?.user.id !== userId) expire(); })
      .catch(() => { if (owned(token)) expire(); });
    return () => { active.current = false; epoch.current++; readAbort.current?.abort(); listener.subscription.unsubscribe(); };
  }, [expire, owned, userId]);
  useEffect(() => {
    previewSequence.current++;
    // A changed remote resource must hide the previous owner's/filter's preview before fetching.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSharePreview(null); setErrors(previous => section === 'leaderboard' ? { ...emptyErrors, hall: previous.hall, activity: previous.activity } : emptyErrors); void load();
    return () => { sequence.current++; readAbort.current?.abort(); };
  }, [criterion, period, hallGroup, section, surface, load]);
  useEffect(() => {
    if (section !== 'leaderboard') return;
    const token = epoch.current, abort = new AbortController();
    let cancelled = false;
    // Returning from another section must revalidate public cards before showing them.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(previous => ({ ...previous, hall: null, activity: null }));
    setErrors(previous => ({ ...previous, hall: null, activity: null }));
    // Sidebar reads are bounded, independent of the ranking request and its filters.
    void Promise.allSettled((['hall', 'activity'] as const).map(async field => {
      try {
        const page = field === 'hall' ? await api.hall('week', 'all', '0', abort.signal)
          : await api.activity('0', abort.signal);
        if (!cancelled && owned(token)) setData(previous => ({ ...previous, [field]: page }));
      } catch (error) { if (!cancelled) report(error, field, token); }
    }));
    return () => { cancelled = true; abort.abort(); };
  }, [api, owned, report, section]);
  async function preview(source: { sourceKind: LearningSharePreviewData['sourceKind']; sourceRef: string }) {
    const token = epoch.current, request = ++previewSequence.current;
    if (!owned(token)) return;
    setSharePreview(null); setErrors(e => ({ ...e, share: null }));
    try {
      const result = await api.preview(current.current.surface, source.sourceKind, source.sourceRef);
      if (owned(token) && request === previewSequence.current) setSharePreview(result);
    } catch (error) { if (request === previewSequence.current) report(error, 'share', token); }
  }
  async function mutate(operation: () => Promise<unknown>) {
    const token = epoch.current;
    if (!owned(token) || busy.current) throw new Error('Chưa thể thực hiện thao tác.');
    busy.current = true;
    try { await operation(); if (!owned(token)) throw new PersonalPreviewAccessError('Tài khoản đã thay đổi.'); }
    catch (error) { report(error, 'share', token); throw error; }
    finally { busy.current = false; }
  }
  async function publish(value: LearningSharePreviewData) {
    const token = epoch.current, request = previewSequence.current;
    await mutate(() => api.publish(value));
    if (!owned(token)) return;
    if (request === previewSequence.current) setSharePreview(null);
    showToast('Đã chia sẻ thành tích.', 'success'); await load();
  }
  async function revoke(id: string) {
    const snapshot = current.current.data;
    const cards: LearningPublicCard[] = [...(snapshot.activity?.items ?? []), ...(snapshot.hall?.leaders ?? []), ...(snapshot.hall?.journeys ?? []), ...(snapshot.hall?.records ?? [])];
    await mutate(() => api.revoke(id, cards.some(item => item.id === id && item.group === 'daily_milestones')));
    await load();
  }
  return <CommunityWorkspace {...data} section={section} onSectionChange={setSection} criterion={criterion} period={period}
    hallGroup={hallGroup} surface={surface} sharePreview={sharePreview} errors={errors} loading={loading} accessExpired={accessExpired}
    onFilter={(nextCriterion, nextPeriod) => { setCriterion(nextCriterion); setPeriod(nextPeriod); }} onHallFilter={setHallGroup}
    onSurfaceChange={setSurface} onMore={() => void load(true)} onRetry={() => void load()}
    onPrivacy={() => router.push('/app/progress/privacy')} onBack={() => router.push('/app/progress')}
    onPreview={source => void preview(source)} onCancelShare={() => { previewSequence.current++; setSharePreview(null); }}
    onPublish={publish} onRevoke={revoke} />;
}
