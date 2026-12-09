// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { clearNavigationSnapshot, readNavigationSnapshot, runNavigationMutation, saveNavigationSnapshot } from './navigationSnapshot';
import type { AppCoreData } from '@/services/appDataService';
const core: AppCoreData = { collections: [], topics: [], vocabularies: [], stats: { totalWords: 0, masteredCount: 0, newCount: 0,
  learningCount: 0, dailyStreak: 0, todayStudiedCount: 0 } };
afterEach(() => { clearNavigationSnapshot(); vi.unstubAllEnvs(); });
it('invalidates and blocks snapshots throughout a production mutation', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  let finish!: () => void;
  const pending = new Promise<void>(yes => { finish = yes; });
  saveNavigationSnapshot('a', core, Date.now());
  const write = runNavigationMutation('a', () => pending);
  expect(readNavigationSnapshot('a')).toBeNull();
  saveNavigationSnapshot('a', core, Date.now());
  expect(readNavigationSnapshot('a')).toBeNull();
  finish(); await write;
  expect(readNavigationSnapshot('a')).toBeNull();
});
it('reuses only the same owner snapshot inside its five-minute freshness window', () => {
  saveNavigationSnapshot('a', core, 1000);
  expect(readNavigationSnapshot('a', 1100)?.core).toBe(core);
  expect(readNavigationSnapshot('b', 1100)).toBeNull();
  expect(readNavigationSnapshot('a', 301001)).toBeNull();
});
it('invalidates on sign-out or a mutation and never changes the original freshness timestamp', () => {
  saveNavigationSnapshot('a', core, 1000);
  expect(readNavigationSnapshot('a', 2000)?.savedAt).toBe(1000);
  clearNavigationSnapshot('b'); expect(readNavigationSnapshot('a', 2000)).not.toBeNull();
  clearNavigationSnapshot('a'); expect(readNavigationSnapshot('a', 2000)).toBeNull();
  saveNavigationSnapshot('a', core, 3000); clearNavigationSnapshot(); expect(readNavigationSnapshot('a', 3100)).toBeNull();
});
it('does not retain snapshots while a source write is pending or when it settles', async () => {
  let finish!: () => void;
  const writing = runNavigationMutation('a', () => new Promise<void>(resolve => { finish = resolve; }));
  saveNavigationSnapshot('a', core, 1000); expect(readNavigationSnapshot('a', 1100)).toBeNull();
  finish(); await writing;
  expect(readNavigationSnapshot('a', 1100)).toBeNull();
  saveNavigationSnapshot('a', core, 1000); expect(readNavigationSnapshot('a', 1100)?.core).toBe(core);
});
it('expires yesterday statistics across Vietnamese midnight even inside the freshness window', () => {
  saveNavigationSnapshot('a', core, Date.parse('2026-12-09T23:59:30+07:00'));
  expect(readNavigationSnapshot('a', Date.parse('2026-12-10T00:00:10+07:00'))).toBeNull();
});
