// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import type { ComponentProps } from 'react';
import type { FlashcardMode } from '@/components/FlashcardMode';
const mocked = vi.hoisted(() => ({ lesson: vi.fn(), rate: vi.fn(), auth: null as null | ((event: string, session: unknown) => void), latest: null as unknown }));
vi.mock('../services/personalPreviewService', () => ({ createPersonalPreviewService: () => ({ lesson: mocked.lesson }), PersonalPreviewAccessError: class extends Error {} }));
vi.mock('@/services/vocabService', () => ({ updateUserProgress: mocked.rate }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: {
  getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }),
  onAuthStateChange: (callback: typeof mocked.auth) => { mocked.auth = callback; return { data: { subscription: { unsubscribe() {} } } }; },
} }) }));
vi.mock('./PrivateLessonFrame', () => ({ PrivateLessonFrame: (props: { accessExpired: boolean; children: React.ReactNode }) => props.accessExpired ? <p>expired</p> : props.children }));
vi.mock('@/components/FlashcardMode', () => ({ FlashcardMode: (props: unknown) => { mocked.latest = props; return <p>lesson</p>; } }));
import { PrivateFlashcardPreview } from './PrivateFlashcardPreview';
let dom: Awaited<ReturnType<typeof mount>> | undefined;
const props = () => mocked.latest as ComponentProps<typeof FlashcardMode>;
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocked.lesson.mockResolvedValue({ vocabularies: [{ id: 'word', user_id: 'owner', word: 'learn', meaning: 'học' }], topics: [] }); });
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); });
it('opts in only the private lesson and reuses the owner SRS submission once', async () => {
  mocked.rate.mockResolvedValue({ status: 'success', vocabulary_id: 'word', new_status: 'learning', review_count: 1,
    again_count: 0, interval_hours: 24, next_review_at: null });
  dom = await mount(<PrivateFlashcardPreview userId="owner" />);
  expect(props().enableGamification).toBe(true);
  await act(async () => { await props().onUpdateProgress('word', 'learning', 'good', 'key', 'flashcard'); });
  expect(mocked.rate).toHaveBeenCalledExactlyOnceWith('word', 'learning', 'good', 'key', 'flashcard');
  await expect(props().onUpdateProgress('other', 'learning', 'good', 'key')).rejects.toThrow();
  expect(mocked.rate).toHaveBeenCalledTimes(1);
});
it('removes the lesson on account change and rejects a stale rating callback', async () => {
  dom = await mount(<PrivateFlashcardPreview userId="owner" />);
  const oldRate = props().onUpdateProgress;
  await act(async () => { mocked.auth?.('SIGNED_OUT', null); });
  expect(dom.container.textContent).toBe('expired');
  await expect(oldRate('word', 'learning', 'good', 'key')).rejects.toThrow();
  expect(mocked.rate).not.toHaveBeenCalled();
});
