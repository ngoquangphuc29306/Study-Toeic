// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
const mock = vi.hoisted(() => ({ profile: vi.fn(), tick: vi.fn().mockReturnValue(0) }));
vi.mock('@/services/profileService', () => ({ getCurrentProfile: mock.profile }));
vi.mock('@/lib/auth/actions', () => ({ signOut: vi.fn() }));
vi.mock('@/lib/studyTimeTracker', () => ({ addTodayStudySeconds: mock.tick, getStreakFreezeCount: () => 1, getTodayStudyMinutes: () => 0 }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/app/progress' }));
import { Navbar } from './Navbar';
let dom: Awaited<ReturnType<typeof mount>> | undefined;
it('routes knowledge through the supplied navigation guard',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);mock.profile.mockResolvedValue(null);const navigate=vi.fn();
 dom=await mount(<Navbar activeTab="knowledge" setActiveTab={vi.fn()} currentStreak={0} onNavigate={navigate}/>);
 const link=[...dom.container.querySelectorAll('button')].find(a=>a.textContent?.includes('Kiến thức TOEIC'))!;
 await act(async()=>link.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})));
 expect(navigate).toHaveBeenCalledWith('/app/knowledge');
});
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.useRealTimers(); vi.clearAllMocks(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it.each([
  ['development', 'owner', true], ['development', 'other', false],
  ['development', undefined, false], ['production', 'owner', false],
])('gates the progress menu in %s for %s', async (environment, localProgressUserId, visible) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubEnv('NODE_ENV', environment);
  mock.profile.mockResolvedValue({ id: 'owner', displayName: 'Learner', avatarUrl: null });
  const navigate = vi.fn(() => expect(document.activeElement?.textContent).toBe('Cộng đồng'));
  dom = await mount(<Navbar activeTab="dashboard" setActiveTab={vi.fn()} currentStreak={0}
    localProgressUserId={localProgressUserId} onNavigate={navigate} />);
  const trigger = [...dom.container.querySelectorAll('button')].find(button => button.textContent?.includes('Cộng đồng'));
  expect(Boolean(trigger)).toBe(visible);
  if (trigger) {
    await act(async () => trigger.click());
    const links = dom.container.querySelectorAll('nav[aria-label="Cộng đồng"] a');
    expect([...links].map(link => link.textContent)).toEqual(['Bảng xếp hạng', 'Tiến độ cá nhân', 'Quyền riêng tư và hỗ trợ']);
    await act(async () => links[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    expect(navigate).toHaveBeenCalledWith('/app/progress');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  }
});
it('does not count viewing progress or community as study time', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.useFakeTimers();
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  mock.profile.mockResolvedValue({ id: 'owner', displayName: 'Learner', avatarUrl: null });
  dom = await mount(<Navbar activeTab="progress" setActiveTab={vi.fn()} currentStreak={null} trackForegroundTime={false} />);
  await act(async () => { vi.advanceTimersByTime(30000); });
  expect(mock.tick).not.toHaveBeenCalled();
});
it('closes the community disclosure with Escape and restores trigger focus', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubEnv('NODE_ENV', 'development');
  mock.profile.mockResolvedValue({ id: 'owner', displayName: 'Learner', avatarUrl: null });
  dom = await mount(<Navbar activeTab="progress" setActiveTab={vi.fn()} currentStreak={0} localProgressUserId="owner" />);
  const trigger = [...dom.container.querySelectorAll('button')].find(button => button.textContent?.includes('Cộng đồng'))!;
  await act(async () => trigger.click());
  const link = dom.container.querySelector<HTMLAnchorElement>('nav[aria-label="Cộng đồng"] a')!;
  await act(async () => { link.focus(); link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(trigger);
});
