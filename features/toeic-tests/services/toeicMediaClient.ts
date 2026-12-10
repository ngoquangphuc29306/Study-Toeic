import { ToeicReadError, type ToeicSignedMediaResult } from '../readContracts';

export interface ToeicMediaUrlFetcher {
  (testId: string, paths: ReadonlyArray<string>): Promise<ReadonlyArray<ToeicSignedMediaResult>>;
}

export interface ToeicMediaClient {
  get(testId: string, path: string): Promise<ToeicSignedMediaResult>;
  clear(): void;
}

const REFRESH_BUFFER_MS = 45_000;
const MAX_BATCH_PATHS = 20;

function isSignedMediaResult(value: unknown): value is ToeicSignedMediaResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.path === 'string' && typeof item.signedUrl === 'string' && typeof item.expiresAt === 'string' && !Number.isNaN(Date.parse(item.expiresAt)) &&
    (item.sourceType === undefined || item.sourceType === 'storage_path' || item.sourceType === 'external_url');
}

export function createToeicMediaClient(
  fetcher: ToeicMediaUrlFetcher,
  now: () => number = Date.now
): ToeicMediaClient {
  let cache = new Map<string, ToeicSignedMediaResult>();
  const pending = new Map<string, Promise<ToeicSignedMediaResult>>();
  type Batch = { paths: string[]; results: Promise<ReadonlyArray<ToeicSignedMediaResult>> };
  const batches = new Map<string, Batch>();

  function enqueue(testId: string, path: string) {
    let batch = batches.get(testId);
    // The media route accepts at most MAX_BATCH_PATHS per request; overflow starts a new batch.
    if (batch && batch.paths.length >= MAX_BATCH_PATHS) {
      batches.delete(testId);
      batch = undefined;
    }
    if (!batch) {
      const paths: string[] = [];
      let created: Batch | undefined;
      const results = Promise.resolve().then(async () => {
        if (batches.get(testId) === created) batches.delete(testId);
        const items = await fetcher(testId, paths);
        if (items.length !== paths.length) throw new ToeicReadError('MEDIA_NOT_FOUND', 'Incomplete TOEIC media response');
        return items;
      });
      batch = created = { paths, results };
      batches.set(testId, batch);
    }
    const index = batch.paths.push(path) - 1;
    const paths = batch.paths;
    // The signer returns canonical paths in request order. Isolate a bad image from its audio.
    return batch.results.then(items => items[index]).catch(async error => {
      if (paths.length === 1) throw error;
      const [item] = await fetcher(testId, [path]);
      if (!item) throw new ToeicReadError('MEDIA_NOT_FOUND', 'TOEIC media is unavailable');
      return item;
    });
  }

  return {
    async get(testId, path) {
      if (!path.trim()) throw new ToeicReadError('INVALID_INPUT', 'Invalid TOEIC media path');
      const key = `${testId}:${path}`;
      const cached = cache.get(key);
      if (cached && Date.parse(cached.expiresAt) - now() > REFRESH_BUFFER_MS) return cached;
      const existing = pending.get(key);
      if (existing) return existing;
      const target = cache;
      const request = enqueue(testId, path).then(item => {
        target.set(key, item);
        return item;
      }).finally(() => { if (pending.get(key) === request) pending.delete(key); });
      pending.set(key, request);
      return request;
    },
    clear() { cache = new Map(); pending.clear(); },
  };
}

export function createBrowserToeicMediaClient(): ToeicMediaClient {
  return createToeicMediaClient(async (testId, paths) => {
    const response = await fetch(`/api/toeic-tests/${testId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths }),
      cache: 'no-store',
    });
    if (!response.ok) throw new ToeicReadError('MEDIA_SIGNING_FAILED', 'Unable to load TOEIC media');
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || Array.isArray(body) || !Array.isArray((body as { items?: unknown }).items)) {
      throw new ToeicReadError('MEDIA_SIGNING_FAILED', 'Invalid TOEIC media response');
    }
    const items = (body as { items: unknown[] }).items;
    if (!items.every(isSignedMediaResult)) throw new ToeicReadError('MEDIA_SIGNING_FAILED', 'Invalid TOEIC media item');
    return items;
  });
}
