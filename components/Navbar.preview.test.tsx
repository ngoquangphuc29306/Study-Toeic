// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
const mock = vi.hoisted(() => ({ profile: vi.fn(), tick: vi.fn().mockReturnValue(0) }));
vi.mock('@/services/profileService', () => ({ getCurrentProfile: mock.profile }));
vi.mock('@/lib/auth/actions', () => ({ signOut: vi.fn() }));
vi.mock('@/lib/studyTimeTracker', () => ({ addTodayStudySeconds: mock.tick, getStreakFreezeCount: () => 1, getTodayStudyMinutes: () => 0 }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import { Navbar } from './Navbar';
let dom: Awaited<ReturnType<typeof mount>> | undefined;
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.useRealTimers(); vi.clearAllMocks(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it.each([
  ['development', 'owner', true], ['development', 'other', false],
  ['development', undefined, false], ['production', 'owner', false],
])('gates the progress menu in %s for %s', async (environment, localProgressUserId, visible) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubEnv('NODE_ENV', environment);
  mock.profile.mockResolvedValue({ id: 'owner', displayName: 'Learner', avatarUrl: null });
  const navigate = vi.fn();
  dom = await mount(<Navbar activeTab="dashboard" setActiveTab={vi.fn()} currentStreak={0}
    localProgressUserId={localProgressUserId} onNavigate={navigate} />);
  const link = dom.container.querySelector<HTMLAnchorElement>('a[href="/app/progress"]');
  expect(Boolean(link)).toBe(visible);
  if (link) { expect(link.getAttribute('aria-label')).toBe('Tiến độ học tập');
    await act(async () => link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    expect(navigate).toHaveBeenCalledWith('/app/progress'); }
});
it('does not count viewing progress or community as study time', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.useFakeTimers();
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  mock.profile.mockResolvedValue({ id: 'owner', displayName: 'Learner', avatarUrl: null });
  dom = await mount(<Navbar activeTab="progress" setActiveTab={vi.fn()} currentStreak={null} trackForegroundTime={false} />);
  await act(async () => { vi.advanceTimersByTime(30000); });
  expect(mock.tick).not.toHaveBeenCalled();
});
