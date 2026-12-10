import type { ToeicAttemptSession } from '../attemptContracts';
import type { ToeicTestPartPayload } from '../readContracts';
import type { ToeicTestPart } from '../types';
import { createBrowserToeicMediaClient } from './toeicMediaClient';
import { preconnectToeicMedia } from './toeicMediaPreconnect';
import { ToeicPartContentCache } from './toeicPartContentCache';
import { getPublishedToeicTestPart } from './toeicTestReadService';

const partNumbers = [1, 2, 3, 4, 5, 6, 7] as const;
async function readPartCounts(testId: string, parts: ToeicPartContentCache) {
  const { createClient } = await import('@/lib/supabase/client');
  const { data, error } = await createClient().rpc('get_published_toeic_part_counts', { p_test_id: testId });
  if (error?.code === 'PGRST202') {
    // Support databases that have not yet received the counts migration.
    const payloads = await Promise.all(partNumbers.map(part => parts.get(testId, part)));
    return Object.fromEntries(payloads.map(p => [p.part, p.questions.length])) as Record<ToeicTestPart, number>;
  }
  if (error || !data || !partNumbers.every(part => Number.isInteger(data[part]) && data[part] >= 0)) {
    throw new Error('Không thể tải số câu');
  }
  return data as Record<ToeicTestPart, number>;
}

export interface UpcomingMedia { audio?: string | null; image?: string | null }

export function createAttemptResources() {
  preconnectToeicMedia();
  const parts = new ToeicPartContentCache(getPublishedToeicTestPart);
  const media = createBrowserToeicMediaClient();
  let buffered: HTMLAudioElement | undefined;
  const counts = new Map<string, Promise<Record<ToeicTestPart, number>>>();
  const preloadedImages = new Set<string>();
  return {
    parts,
    media,
    /**
     * Sign the media of the next few questions in one batched request and fetch their images,
     * so moving on finds them in cache. Failures are ignored: the question signs again when shown.
     */
    warmAhead(testId: string, upcoming: ReadonlyArray<UpcomingMedia>) {
      for (const { audio, image } of upcoming) {
        if (audio) void media.get(testId, audio).catch(() => undefined);
        if (image) {
          void media.get(testId, image).then(({ signedUrl }) => {
            if (typeof Image === 'undefined' || preloadedImages.has(signedUrl)) return;
            preloadedImages.add(signedUrl);
            const preload = new Image();
            preload.decoding = 'async';
            preload.src = signedUrl;
          }).catch(() => undefined);
        }
      }
    },
    getCounts(testId: string) {
      const existing = counts.get(testId);
      if (existing) return existing;
      const request = readPartCounts(testId, parts).catch(error => { counts.delete(testId); throw error; });
      counts.set(testId, request);
      return request;
    },
    async warmQuestion(payload: ToeicTestPartPayload, questionId?: string) {
      const question = questionId ? payload.questions.find(q => q.id === questionId) : payload.questions[0];
      if (!question || question.part > 4) return;
      const passage = payload.passages.find(p => p.id === question.passageId);
      const audio = passage?.audioPath ?? question.audioPath;
      if (!audio) return;
      const image = passage?.imagePath ?? question.imagePath;
      if (image) void media.get(payload.test.id, image).catch(() => undefined);
      const { signedUrl } = await media.get(payload.test.id, audio);
      if (buffered?.src === signedUrl) return buffered;
      buffered = new Audio();
      buffered.preload = 'auto';
      buffered.src = signedUrl;
      return buffered;
    },
  };
}

// Start buffering in the dialog. Give a cold clip a short head start before
// creating the timed attempt, including browsers that defer media until play.
export async function prepareExamAudio(resources: ReturnType<typeof createAttemptResources>, testId: string, part: ToeicTestPart) {
  if (part > 4) return;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      resources.parts.get(testId, part).then(async payload => {
        const audio = await resources.warmQuestion(payload);
        if (!audio || audio.readyState >= 3 || controller.signal.aborted) return;
        await new Promise<void>(resolve => {
          audio.addEventListener('canplay', () => resolve(), { once: true, signal: controller.signal });
          audio.addEventListener('error', () => resolve(), { once: true, signal: controller.signal });
          controller.signal.addEventListener('abort', () => resolve(), { once: true });
        });
      }).catch(() => undefined),
      new Promise<void>(resolve => { timer = setTimeout(resolve, 1200); }),
    ]);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

type Launch = { session: ToeicAttemptSession; resources: ReturnType<typeof createAttemptResources>; receivedAt: number };
let launch: Launch | undefined;

export function handOffAttempt(session: ToeicAttemptSession, resources: Launch['resources']) {
  launch = { session, resources, receivedAt: Date.now() };
}

export function takeAttemptLaunch(attemptId: string) {
  const value = launch;
  launch = undefined;
  if (!value || value.session.attemptId !== attemptId) return;
  const elapsed = Date.now() - value.receivedAt;
  if (elapsed < 0 || elapsed > 15_000) return;
  return { resources: value.resources, session: {
    ...value.session,
    serverNow: new Date(Date.parse(value.session.serverNow) + elapsed).toISOString(),
    remainingSeconds: value.session.remainingSeconds === null ? null : Math.max(0, value.session.remainingSeconds - Math.floor(elapsed / 1000)),
  } };
}
