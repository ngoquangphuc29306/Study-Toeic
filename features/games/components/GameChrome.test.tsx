// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { GameChrome } from './GameChrome';
import { useGameNavigationGuard } from '../hooks/useGameNavigationGuard';
const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/services/dashboardService', () => ({ getDashboardMetrics: vi.fn().mockResolvedValue({ studyStreak: 0, streakFreezeCount: 0 }) }));
vi.mock('@/components/Navbar', () => ({ Navbar: ({ setActiveTab, children }: { setActiveTab: (s: string) => void; children?: React.ReactNode }) =>
  <><button onClick={() => setActiveTab('dashboard')}>Trang chủ</button>{children}</> }));
afterEach(() => vi.clearAllMocks());
it('confirms and releases a live room before navbar navigation', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const leave = vi.fn().mockResolvedValue(undefined);
  function Active() { useGameNavigationGuard(leave); return <p>Đang chơi</p>; }
  const dom = await mount(<GameChrome><Active /></GameChrome>);
  try {
    await click(dom.container.querySelector('button')!);
    expect(push).not.toHaveBeenCalled();
    expect(dom.container.querySelector('[role="dialog"]')).not.toBeNull();
    const confirm = [...dom.container.querySelectorAll('button')].find(b => b.textContent === 'Rời game')!;
    await act(async () => { confirm.click(); });
    expect(leave).toHaveBeenCalledOnce();
    expect(push).toHaveBeenCalledWith('/app');
  } finally { await dom.unmount(); }
});
