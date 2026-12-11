// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
const mock = vi.hoisted(() => ({ push: vi.fn(), navbar: null as unknown, callback: null as null | ((event: string, session: unknown) => void) }));
vi.mock('@/components/Navbar', () => ({ Navbar: (props: unknown) => { mock.navbar = props; return <><nav>Shared Navbar</nav>{(props as { children?: React.ReactNode }).children}</>; } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mock.push }) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: {
  getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }),
  onAuthStateChange: (callback: typeof mock.callback) => { mock.callback = callback; return { data: { subscription: { unsubscribe() {} } } }; },
} }) }));
import { ProgressChrome } from './ProgressChrome';
import { useProgressHeader } from './progressHeader';
let dom: Awaited<ReturnType<typeof mount>> | undefined;
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); vi.clearAllMocks(); });
it('renders the existing Navbar without fetching collection data, and uses soft navigation', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
  dom = await mount(<ProgressChrome userId="owner"><p>Progress</p></ProgressChrome>);
  expect(dom.container.textContent).toContain('Shared Navbar'); expect(fetcher).not.toHaveBeenCalled();
  const props = mock.navbar as { activeTab: string; setActiveTab(tab: string): void; currentStreak: number | null };
  expect(props.activeTab).toBe('progress'); expect(props.currentStreak).toBeNull();
  await act(async () => props.setActiveTab('vocab-manager'));
  expect(mock.push).toHaveBeenCalledWith('/app?tab=vocab-manager');
});
it('shares the already-loaded progress summary and hides old identity when the account changes', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  function Child() { const header = useProgressHeader(); return <button onClick={() => header?.update({ currentStreak: 7, freezeCount: 2 })}>Update</button>; }
  dom = await mount(<ProgressChrome userId="owner"><Child /></ProgressChrome>);
  await act(async () => dom!.container.querySelector('button')!.click());
  expect(mock.navbar).toMatchObject({ currentStreak: 7, streakFreezeCount: 2 });
  await act(async () => mock.callback?.('SIGNED_OUT', null));
  expect(dom.container.textContent).not.toContain('Shared Navbar'); expect(dom.container.querySelector('button')).toBeNull();
});
