'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/contexts/ToastContext';
import { createPersonalPreviewService, PersonalPreviewAccessError } from '../services/personalPreviewService';
import type { BadgeCollectionData, GoalChange, LearningHistoryPage, LearningPreferencesPatch, LearningReminder,
  PersonalProgressData, ProgressPeriod, ProgressSection, SessionResult } from '../types';
import { PersonalWorkspace } from './PersonalWorkspace';
import { useProgressHeader } from './progressHeader';

type Errors = { progress: string | null; badges: string | null; history: string | null; activity: string | null };
const emptyErrors: Errors = { progress: null, badges: null, history: null, activity: null };

export function PersonalPreview({ userId, activityReference = null }: { userId: string; activityReference?: string | null }) {
  return <PersonalController key={userId} userId={userId} activityReference={activityReference} />;
}

function PersonalController({ userId, activityReference }: { userId: string; activityReference: string | null }) {
  const api = useMemo(() => createPersonalPreviewService(userId), [userId]);
  const header = useProgressHeader();
  const router = useRouter();
  const { showToast } = useToast();
  const [section, setSection] = useState<ProgressSection>('overview');
  const [period, setPeriod] = useState<ProgressPeriod>('week');
  const [progress, setProgress] = useState<PersonalProgressData | null>(null);
  const [settingsProgress, setSettingsProgress] = useState<PersonalProgressData | null>(null);
  const [badges, setBadges] = useState<BadgeCollectionData | null>(null);
  const [history, setHistory] = useState<LearningHistoryPage | null>(null);
  const [activity, setActivity] = useState<SessionResult | null>(null);
  const [errors, setErrors] = useState<Errors>(emptyErrors);
  const [loading, setLoading] = useState(true);
  const [accessExpired, setAccessExpired] = useState(false);
  useEffect(() => {
    if (progress && !accessExpired && header?.userId === userId)
      header.update({ currentStreak: progress.currentStreak, freezeCount: progress.freezeCount });
  }, [accessExpired, progress, header, userId]);
  const generation = useRef(0);
  const mounted = useRef(false);
  const expired = useRef(false);
  const progressSequence = useRef(0);
  const badgeSequence = useRef(0);
  const preferenceBusy = useRef(false);
  const preferenceQueue = useRef<Promise<void>>(Promise.resolve());
  const historyBusy = useRef(false);
  const feedbackBusy = useRef(false);
  const current = useRef({ section, period, history, progress });
  useLayoutEffect(() => { current.current = { section, period, history, progress }; });
  const owned = useCallback((token: number) => mounted.current && !expired.current && generation.current === token, []);
  const expire = useCallback(() => {
    expired.current = true;
    generation.current += 1;
    setAccessExpired(true);
    setProgress(null); setSettingsProgress(null); setBadges(null); setHistory(null); setActivity(null);
    setErrors(emptyErrors); setLoading(false);
  }, []);
  const readError = useCallback((field: keyof Errors, error: unknown, token: number) => {
    if (!owned(token)) return;
    if (error instanceof PersonalPreviewAccessError) { expire(); return; }
    if (error instanceof Error && error.name === 'AbortError') return;
    setErrors(previous => ({ ...previous, [field]: error instanceof Error ? error.message : 'Chưa thể tải dữ liệu.' }));
  }, [expire, owned]);

  const loadProgress = useCallback(async (selected: ProgressPeriod, syncSettings = false, signal?: AbortSignal) => {
    const token = generation.current; const sequence = ++progressSequence.current;
    if (!owned(token)) return;
    try {
      const data = await api.progress(selected, signal);
      if (!owned(token) || sequence !== progressSequence.current) return;
      setProgress(data);
      setSettingsProgress(previous => syncSettings || previous === null ? data : previous);
      setErrors(previous => ({ ...previous, progress: null }));
    } catch (error) { if (sequence === progressSequence.current) readError('progress', error, token); }
  }, [api, owned, readError]);

  const loadBadges = useCallback(async (signal?: AbortSignal) => {
    const token = generation.current; const sequence = ++badgeSequence.current;
    if (!owned(token) || preferenceBusy.current) return;
    try {
      const data = await api.badges(signal);
      if (!owned(token) || sequence !== badgeSequence.current || preferenceBusy.current) return;
      setBadges(data); setErrors(e => ({ ...e, badges: null }));
    } catch (error) { if (sequence === badgeSequence.current) readError('badges', error, token); }
  }, [api, owned, readError]);

  const reload = useCallback(async (syncSettings = false, signal?: AbortSignal) => {
    const token = generation.current;
    if (!owned(token)) return;
    setLoading(true);
    const reads = [loadProgress(current.current.period, syncSettings, signal),
      loadBadges(signal),
      api.history(null, signal).then(data => { if (owned(token)) { setHistory(data); setErrors(e => ({ ...e, history: null })); } })
        .catch(error => readError('history', error, token))];
    if (activityReference) reads.push(api.activity(activityReference, signal)
      .then(data => { if (owned(token)) { setActivity(data); setErrors(e => ({ ...e, activity: null })); } })
      .catch(error => readError('activity', error, token)));
    await Promise.all(reads);
    if (owned(token)) setLoading(false);
  }, [activityReference, api, loadBadges, loadProgress, owned, readError]);

  useEffect(() => {
    const token = ++generation.current;
    mounted.current = true;
    expired.current = false;
    const abort = new AbortController();
    const client = createClient();
    const { data: listener } = client.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (owned(token) && session?.user.id !== userId) { abort.abort(); expire(); }
    });
    void client.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      if (owned(token) && data.session?.user.id !== userId) { abort.abort(); expire(); }
    }).catch(() => { if (owned(token)) expire(); });
    void reload(false, abort.signal);
    return () => { mounted.current = false; generation.current += 1; abort.abort(); listener.subscription.unsubscribe(); };
  }, [expire, owned, reload, userId]);

  useEffect(() => {
    if (!activityReference || activity?.status !== 'pending' || accessExpired) return;
    const token = generation.current;
    let cancelled = false; let busy = false;
    const poll = async () => {
      if (cancelled || busy || !owned(token) || document.visibilityState !== 'visible') return;
      busy = true;
      try { const data = await api.activity(activityReference); if (!cancelled && owned(token)) setActivity(data); }
      catch (error) { if (!cancelled) readError('activity', error, token); }
      finally { busy = false; }
    };
    const timer = setInterval(() => void poll(), 5000);
    document.addEventListener('visibilitychange', poll);
    return () => { cancelled = true; clearInterval(timer); document.removeEventListener('visibilitychange', poll); };
  }, [accessExpired, activity, activityReference, api, owned, readError]);

  useEffect(() => {
    if (loading || accessExpired || (section !== 'overview' && section !== 'activity')) return;
    let cancelled = false;
    async function claim() {
      const token = generation.current;
      if (cancelled || feedbackBusy.current || !owned(token) || document.visibilityState !== 'visible') return;
      const context = current.current.section;
      if (context !== 'overview' && context !== 'activity') return;
      if (context === 'activity' && (!activityReference || activity?.status !== 'confirmed')) return;
      feedbackBusy.current = true;
      try {
        const feedback = await api.feedback(context === 'activity' ? 'results' : 'overview', context === 'activity' ? activityReference : null);
        if (cancelled || !owned(token) || current.current.section !== context || document.visibilityState !== 'visible') return;
        const parts: string[] = [];
        if (feedback.levels.length) parts.push(`Bạn đã lên Level ${feedback.levels.reduce((max, n) => Math.max(max, n), 1)}`);
        if (feedback.badges.length) parts.push('Bạn vừa mở thêm huy hiệu');
        if (feedback.goals.length) parts.push('Bạn đã hoàn thành mục tiêu học tập');
        if (parts.length) showToast(parts.join(' · '), 'success');
        if (feedback.reminder) showToast('Đến lịch học bạn đã chọn. Bạn có thể bắt đầu một phiên ngắn khi thuận tiện.', 'info');
        if (feedback.statusChanged) showToast('Thông tin chuỗi học đã được cập nhật. Bạn có thể xem lại tiến bộ cá nhân.', 'info');
      } catch (error) { if (owned(token) && error instanceof PersonalPreviewAccessError) expire(); }
      finally { feedbackBusy.current = false; }
    }
    void claim();
    const timer = setInterval(() => void claim(), 60000);
    document.addEventListener('visibilitychange', claim);
    return () => { cancelled = true; clearInterval(timer); document.removeEventListener('visibilitychange', claim); };
  }, [accessExpired, activity?.status, activityReference, api, expire, loading, owned, section, showToast]);

  async function mutate<T>(operation: () => Promise<T>): Promise<T> {
    const token = generation.current;
    if (!owned(token)) throw new PersonalPreviewAccessError('Phiên truy cập đã thay đổi.');
    try {
      const result = await operation();
      if (!owned(token)) throw new PersonalPreviewAccessError('Phiên truy cập đã thay đổi.');
      return result;
    } catch (error) { if (owned(token) && error instanceof PersonalPreviewAccessError) expire(); throw error; }
  }
  async function saveGoal(change: GoalChange) {
    const token = generation.current;
    const goal = await mutate(() => api.goal(change));
    if (!owned(token)) return;
    const field = change.periodKind === 'day' ? 'dayGoal' : change.action === 'set' ? 'nextWeekGoal' : 'weekGoal';
    setSettingsProgress(previous => previous && { ...previous, [field]: goal });
    setProgress(previous => previous && { ...previous, [field]: goal });
    void loadProgress(current.current.period);
  }
  async function savePreferences(patch: LearningPreferencesPatch) {
    const token = generation.current;
    // Separate preference forms share one ordered write stream and invalidate old reads.
    const operation = preferenceQueue.current.then(async () => {
      if (!owned(token)) throw new PersonalPreviewAccessError('Phiên truy cập đã thay đổi.');
      preferenceBusy.current = true; badgeSequence.current += 1;
      try {
        const data = await mutate(() => api.preferences(patch));
        if (owned(token)) setBadges(data);
      } finally { preferenceBusy.current = false; badgeSequence.current += 1; }
    });
    preferenceQueue.current = operation.catch(() => undefined);
    await operation;
  }
  async function saveReminder(reminder: LearningReminder) {
    const token = generation.current;
    await savePreferences({ reminderEnabled: reminder.enabled, reminderDays: reminder.days,
      reminderTime: reminder.time, reminderPaused: reminder.paused });
    if (!owned(token)) return;
    setSettingsProgress(previous => previous && { ...previous, reminder });
    void loadProgress(current.current.period);
  }
  async function pause(paused: boolean, expectedVersion: number) {
    const token = generation.current;
    await mutate(() => api.pause(paused, expectedVersion));
    if (!owned(token)) return;
    await loadProgress(current.current.period);
  }
  async function moreHistory() {
    const cursor = current.current.history?.nextCursor;
    if (!cursor || historyBusy.current) return;
    historyBusy.current = true;
    const token = generation.current;
    try {
      const data = await mutate(() => api.history(cursor));
      if (!owned(token)) return;
      setHistory(previous => previous && { items: [...new Map([...previous.items, ...data.items].map(item => [item.id, item])).values()], nextCursor: data.nextCursor });
    } finally { historyBusy.current = false; }
  }
  return <PersonalWorkspace section={section} onSectionChange={setSection}
    progress={progress} settingsProgress={settingsProgress} badges={badges} history={history} activity={activity}
    hasActivity={!!activityReference} loading={loading} accessExpired={accessExpired} errors={errors}
    onRetry={() => void reload(true)} onPeriodChange={next => { setPeriod(next); void loadProgress(next); }}
    onPause={pause} onContinueLearning={() => router.push('/app/progress/learn')} onPrivacy={() => router.push('/app/progress/privacy')}
    onCommunity={() => router.push('/app/progress/community')} onSaveGoal={saveGoal} onSaveReminder={saveReminder}
    onSaveBadges={ids => savePreferences({ selectedBadges: ids })} onSaveAppearance={savePreferences} onLoadMoreHistory={moreHistory} />;
}
