import { afterEach, expect, it, vi } from 'vitest';
import type { ToeicAttemptSession } from '../attemptContracts';
import { createAttemptResources, handOffAttempt, takeAttemptLaunch } from './toeicAttemptLaunch';

const session: ToeicAttemptSession = {
  attemptId: 'attempt', testId: 'test', mode: 'exam', status: 'in_progress', selectedParts: [1],
  startedAt: '2026-01-01T00:00:00Z', deadlineAt: '2026-01-01T02:00:00Z',
  totalQuestions: 0, questions: [], answers: [], serverNow: '2026-01-01T00:00:00Z', remainingSeconds: 7200,
};

afterEach(() => { vi.useRealTimers(); });

it('hands the start response to one matching navigation and counts travel time against the deadline', () => {
  vi.useFakeTimers();
  const resources = createAttemptResources();
  handOffAttempt(session, resources);
  vi.advanceTimersByTime(2500);
  const launch = takeAttemptLaunch('attempt');
  expect(launch?.resources).toBe(resources);
  expect(launch?.session.remainingSeconds).toBe(7198);
  expect(launch?.session.serverNow).toBe('2026-01-01T00:00:02.500Z');
  expect(takeAttemptLaunch('attempt')).toBeUndefined();
});

it('uses the authoritative session read for another attempt or a late navigation', () => {
  vi.useFakeTimers();
  const resources = createAttemptResources();
  handOffAttempt(session, resources);
  expect(takeAttemptLaunch('other')).toBeUndefined();
  handOffAttempt(session, resources);
  vi.advanceTimersByTime(16000);
  expect(takeAttemptLaunch('attempt')).toBeUndefined();
});

it('signs upcoming audio and images in one request and pre-fetches each image once', async () => {
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const { paths } = JSON.parse(init.body) as { paths: string[] };
    return { ok: true, json: async () => ({ items: paths.map(path => ({ path, signedUrl: `https://r2.test/${path}?sig`, expiresAt: '2099-01-01T00:00:00Z' })) }) };
  });
  const loaded: string[] = [];
  class FakeImage { decoding = ''; set src(value: string) { loaded.push(value); } }
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('Image', FakeImage);
  try {
    const resources = createAttemptResources();
    resources.warmAhead('test', [{ audio: 'a1.mp3', image: 'i1.webp' }, { audio: 'a2.mp3', image: 'i1.webp' }, { audio: null, image: null }]);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).paths).toEqual(['a1.mp3', 'i1.webp', 'a2.mp3']);
    expect(loaded).toEqual(['https://r2.test/i1.webp?sig']);
  } finally {
    vi.unstubAllGlobals();
  }
});
