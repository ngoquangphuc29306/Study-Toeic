// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { useReviewReminder } from './useReviewReminder';
const mocked = vi.hoisted(() => ({ feedback: vi.fn(), toast: vi.fn(), access: {
  ownerId: 'owner', enabled: true, ready: true,
} }));
vi.mock('@/features/gamification/components/LearningRollout', () => ({ useLearningRollout: () => mocked.access }));
vi.mock('@/features/gamification/services/personalPreviewService', () => ({
  createPersonalPreviewService: () => ({ feedback: mocked.feedback }),
}));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ showToast: mocked.toast }) }));
let latest: ReturnType<typeof useReviewReminder>;
function Probe({ blocked = false }: { blocked?: boolean }) {
  latest = useReviewReminder({ authStatus: 'authenticated', dataStatus: 'success', authUserId: 'owner',
    dashboardDueCount: 5, vocabularies: [], lastDataLoadedAt: 100, lastStudySessionCompletedAt: null,
    isBlocked: blocked, onReviewNow() {}, onNoDueVocabulary() {} });
  return null;
}
let dom: Awaited<ReturnType<typeof mount>>;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.clearAllMocks();
  mocked.feedback.mockResolvedValue({ levels: [], badges: [], goals: [], reminder: false, statusChanged: false });
});
afterEach(async () => { await dom?.unmount(); vi.unstubAllGlobals(); });
it('replaces the legacy due popup with the server opt-in and daily quota', async () => {
  dom = await mount(<Probe />);
  expect(latest.isOpen).toBe(false);
  expect(mocked.feedback).toHaveBeenCalledWith('overview');
  expect(mocked.toast).not.toHaveBeenCalled();
});
it('does not claim during a lesson and suppresses a late reminder after a lesson starts', async () => {
  let resolve!: (value: unknown) => void;
  mocked.feedback.mockReturnValue(new Promise(yes => { resolve = yes; }));
  dom = await mount(<Probe blocked />);
  expect(mocked.feedback).not.toHaveBeenCalled();
  await dom.render(<Probe />);
  expect(mocked.feedback).toHaveBeenCalledOnce();
  await dom.render(<Probe blocked />);
  await act(async () => { resolve({ levels: [], badges: [], goals: [], reminder: true, statusChanged: false }); });
  expect(mocked.toast).not.toHaveBeenCalled();
});
