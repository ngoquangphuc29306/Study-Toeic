'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { applyRatingResult } from '@/lib/srs/applyRatingResult';
import { updateUserProgress, type SrsRating } from '@/services/vocabService';
import type { RatingResult } from '@/services/progressService';
import type { VocabularyStudyMode } from '@/lib/types';
import { FlashcardMode } from '@/components/FlashcardMode';
import { createPersonalPreviewService, PersonalPreviewAccessError } from '../services/personalPreviewService';
import type { PreviewLessonData } from '../types';
import { PrivateLessonFrame } from './PrivateLessonFrame';
import { runNavigationMutation } from '../services/navigationSnapshot';

export function PrivateFlashcardPreview({ userId }: { userId: string }) {
  return <PrivateFlashcardController key={userId} userId={userId} />;
}
function PrivateFlashcardController({ userId }: { userId: string }) {
  const router = useRouter();
  const api = useMemo(() => createPersonalPreviewService(userId), [userId]);
  const [lesson, setLesson] = useState<PreviewLessonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const generation = useRef(0); const active = useRef(false); const blocked = useRef(false);
  const lessonRef = useRef(lesson);
  useLayoutEffect(() => { lessonRef.current = lesson; });
  const owned = useCallback((token: number) => active.current && !blocked.current && token === generation.current, []);
  const close = useCallback(() => { blocked.current = true; generation.current += 1; setExpired(true); setLesson(null); setLoading(false); }, []);
  const load = useCallback(async (signal?: AbortSignal) => {
    const token = generation.current;
    if (!owned(token)) return;
    setLoading(true); setError(null);
    try { const data = await api.lesson(signal); if (owned(token)) setLesson(data); }
    catch (cause) {
      if (!owned(token)) return;
      if (cause instanceof PersonalPreviewAccessError) close();
      else if (!(cause instanceof Error && cause.name === 'AbortError')) setError(cause instanceof Error ? cause.message : 'Chưa thể tải bài học.');
    } finally { if (owned(token)) setLoading(false); }
  }, [api, close, owned]);
  useEffect(() => {
    const token = ++generation.current; active.current = true; blocked.current = false;
    const abort = new AbortController(); const client = createClient();
    const { data } = client.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (owned(token) && session?.user.id !== userId) { abort.abort(); close(); }
    });
    void client.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      if (owned(token) && data.session?.user.id !== userId) { abort.abort(); close(); }
    }).catch(() => { if (owned(token)) close(); });
    void load(abort.signal);
    return () => { active.current = false; generation.current += 1; abort.abort(); data.subscription.unsubscribe(); };
  }, [close, load, owned, userId]);
  async function rate(id: string, status: 'learning' | 'mastered', rating?: SrsRating, key?: string, mode?: VocabularyStudyMode): Promise<RatingResult> {
    const token = generation.current;
    if (!owned(token) || !key || !lessonRef.current?.vocabularies.some(word => word.id === id && word.user_id === userId))
      throw new Error('Phiên học hoặc tài khoản đã thay đổi.');
    // Reuse the existing owner-checked, idempotent SRS RPC, without replacing it.
    const result = await runNavigationMutation(userId, () => updateUserProgress(id, status, rating, key, mode));
    if (owned(token)) setLesson(previous => previous && { ...previous,
      vocabularies: previous.vocabularies.map(word => word.id === id ? applyRatingResult(word, result) : word) });
    return result;
  }
  return <PrivateLessonFrame loading={loading} error={error} empty={lesson?.vocabularies.length === 0}
    accessExpired={expired} onRetry={() => void load()} onBack={() => router.push('/app/progress')}>
    {lesson && !expired && !loading && !error && <FlashcardMode enableGamification userId={userId}
      vocabularies={lesson.vocabularies} topics={lesson.topics} selectedTopicId="all" onUpdateProgress={rate}
      onBackToDashboard={() => router.push('/app/progress')} onSwitchToSynonyms={() => router.push('/app?tab=synonyms')} />}
  </PrivateLessonFrame>;
}
