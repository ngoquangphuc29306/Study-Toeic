'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useLearningRollout } from '../components/LearningRollout';

type Feature = 'flashcard' | 'synonym' | 'game' | 'toeic';
type Focus = 'vocabulary' | 'grammar' | 'listening' | 'reading' | 'unknown';

/** Off in legacy callers; enable only from an authorized rollout entry. Source ownership is verified by the server. */
export function useStudyTime(feature: Feature, sourceId: string | null, focus: Focus, owner?: string | null, longRead = false, enabled?: boolean) {
  const rollout = useLearningRollout(owner);
  const active = enabled ?? rollout.enabled;
  const accountOwner = owner ?? rollout.ownerId;
  const identity = useRef<{ scope: string; key: string } | null>(null);
  const readingContext = useRef(longRead);
  useLayoutEffect(() => { readingContext.current = longRead; }, [longRead]);
  useEffect(() => {
    if (!active || !sourceId || owner === null) return;
    const scope = [feature, sourceId, accountOwner].join(':');
    if (identity.current?.scope !== scope) identity.current = { scope, key: crypto.randomUUID() };
    const key = identity.current.key;
    const client = createClient();
    let cancelled = false;
    let sessionId: string | null = null;
    let sequence = 0;
    let controlVersion = 0;
    let busy = false;
    let interacted = true;
    let gestureAt = 0;
    let media: HTMLMediaElement | null = null;
    let manualAudio = false;
    let seek = false;
    let pending: { sequence: number; version: number; state: Record<string, unknown> } | null = null;
    const queued: Array<{ end: boolean; state: Record<string, unknown> }> = [];

    function captureState(end: boolean): Record<string, unknown> {
      return {
            foreground: !end && document.visibilityState === 'visible' && document.hasFocus(),
            interaction: interacted, focus, long_read: readingContext.current, end,
            ...(media && Number.isFinite(media.currentTime) ? {
              audio_started: manualAudio,
              audio_playing: !end && manualAudio && !media.paused && !media.ended,
              position: media.currentTime, rate: media.playbackRate, seek,
              focus: manualAudio ? 'listening' : focus,
            } : {}),
      };
    }
    async function checkpoint(end = false, enqueue = false, snapshot?: Record<string, unknown>) {
      if (!sessionId || (cancelled && !end && !snapshot)) return;
      if (busy) {
        if (enqueue || end) queued.push({ end, state: snapshot ?? captureState(end) });
        return;
      }
      busy = true;
      if (!pending) {
        pending = { sequence: sequence + 1, version: controlVersion, state: snapshot ?? captureState(end) };
        interacted = false;
      }
      const action = pending;
      try {
        const { data, error } = await client.rpc('checkpoint_study_session', {
          p_session_id: sessionId,
          p_sequence: action.sequence,
          p_control_version: action.version,
          p_state: action.state,
        });
        if (!error && data && Number.isSafeInteger(data.ackSequence)) {
          sequence = data.ackSequence;
          controlVersion = data.controlVersion;
          pending = null;
          seek = false;
        }
      } catch {
        // Keep the exact pending payload/key for a lost acknowledgement.
      } finally {
        busy = false;
        if (!pending && queued.length) {
          const next = queued.shift()!;
          void checkpoint(next.end, false, next.state);
        }
      }
    }
    async function open() {
      try {
        const { data, error } = await client.rpc('open_study_session', {
          p_client_session_key: key, p_feature: feature, p_source_key: sourceId,
        });
        if (cancelled || error || !data || typeof data.sessionId !== 'string') return;
        sessionId = data.sessionId;
        sequence = data.lastSequence;
        controlVersion = data.controlVersion;
        await checkpoint();
      } catch {
        // Time tracking never interrupts a lesson or its saved result.
      }
    }
    const onInteraction = () => { interacted = true; gestureAt = performance.now(); };
    const onVisibility = () => { void checkpoint(false, true); };
    const onMedia = (event: Event) => {
      if (!(event.target instanceof HTMLMediaElement) || !event.target.hasAttribute('data-learning-audio')) return;
      if (feature !== 'game' && feature !== 'toeic') return;
      if (media !== event.target) { media = event.target; manualAudio = false; }
      if (event.type === 'play') {
        manualAudio = gestureAt > 0 && performance.now() - gestureAt < 1500;
        gestureAt = 0;
      }
      if (event.type === 'seeking') seek = true;
      if (event.type === 'ended' || event.type === 'emptied' || event.type === 'error') manualAudio = false;
      void checkpoint(false, true);
    };
    document.addEventListener('pointerdown', onInteraction, { passive: true });
    document.addEventListener('keydown', onInteraction);
    document.addEventListener('scroll', onInteraction, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onVisibility);
    window.addEventListener('focus', onVisibility);
    const mediaEvents = ['play', 'pause', 'ratechange', 'seeking', 'ended', 'emptied', 'error'];
    for (const name of mediaEvents) document.addEventListener(name, onMedia, true);
    void open();
    const timer = setInterval(() => {
      if (sessionId) void checkpoint();
      else void open();
    }, 15000);
    return () => {
      cancelled = true;
      if (identity.current?.key === key) identity.current = null;
      clearInterval(timer);
      document.removeEventListener('pointerdown', onInteraction);
      document.removeEventListener('keydown', onInteraction);
      document.removeEventListener('scroll', onInteraction, true);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onVisibility);
      window.removeEventListener('focus', onVisibility);
      for (const name of mediaEvents) document.removeEventListener(name, onMedia, true);
      void checkpoint(true);
    };
  }, [feature, sourceId, focus, accountOwner, owner, active]);
}
