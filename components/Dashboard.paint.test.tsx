// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { mount } from '../features/synonym-practice/components/test-utils/dom';
import { Dashboard } from './Dashboard';
import type { DashboardMetrics } from '@/services/dashboardService';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('../hooks/use-prefers-reduced-motion', () => ({ usePrefersReducedMotion: () => false }));
vi.mock('gsap', () => ({ default: {
  context: (fn: () => void) => { fn(); return { revert: () => undefined }; },
  set: vi.fn(),
  timeline: () => {
    const timeline = { fromTo: (nodes: NodeListOf<HTMLElement>, from: { autoAlpha?: number }) => {
      if (from.autoAlpha === 0) for (const node of nodes) node.style.visibility = 'hidden';
      return timeline;
    } }; return timeline;
  },
} }));

it('keeps the visible dashboard content visible when asynchronous metrics finish', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const props = { userId: 'test-user', topics: [], vocabularies: [],
    stats: { totalWords: 0, newCount: 0, learningCount: 0, masteredCount: 0, dailyStreak: 0, todayStudiedCount: 0 },
    weekActivity: [], onSelectTopicForFlashcard: vi.fn(), onSelectTopicForSynonyms: vi.fn(), onOpenCollectionModal: vi.fn() };
  const dom = await mount(<Dashboard {...props} dashboardMetrics={null} isLoadingMetrics />);
  try {
    expect(dom.container.querySelector('h1')).not.toBeNull();
    await dom.render(<Dashboard {...props}
      dashboardMetrics={{ studyStreak: 1 } as DashboardMetrics} isLoadingMetrics={false} />);
    const content = [...dom.container.querySelectorAll<HTMLElement>('[data-dashboard-entrance]')];
    expect(content.length).toBeGreaterThan(0);
    expect(content.every(node => getComputedStyle(node).visibility !== 'hidden')).toBe(true);
  } finally { await dom.unmount(); vi.unstubAllGlobals(); }
});
