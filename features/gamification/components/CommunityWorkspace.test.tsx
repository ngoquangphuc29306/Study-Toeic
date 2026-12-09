// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { CommunityWorkspace, type CommunityWorkspaceProps } from './CommunityWorkspace';
import { leaderboardFourTiedFirstFixture as board, sharePreviewStandardFixture as preview } from './__fixtures__/community.fixtures';
vi.mock('gsap', () => ({ default: { context: () => ({ revert() {} }), fromTo: vi.fn(), set: vi.fn() } }));
let dom: Awaited<ReturnType<typeof mount>> | undefined;
const props = (): CommunityWorkspaceProps => ({ section: 'leaderboard', onSectionChange: vi.fn(), leaderboard: board, hall: null, activity: null,
  profile: null, sources: null, sharePreview: null, criterion: 'xp', period: 'week', hallGroup: 'all', surface: 'feed', loading: false, accessExpired: false,
  errors: { leaderboard: null, hall: null, activity: null, profile: null, sources: null, share: null }, onFilter: vi.fn(), onHallFilter: vi.fn(),
  onSurfaceChange: vi.fn(), onMore: vi.fn(), onRetry: vi.fn(), onPrivacy: vi.fn(), onBack: vi.fn(), onPreview: vi.fn(),
  onPublish: vi.fn().mockResolvedValue(undefined), onCancelShare: vi.fn(), onRevoke: vi.fn().mockResolvedValue(undefined) });
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} })); });
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); });
it('provides keyboard tabs without changing public consent', async () => {
  const value = props(); dom = await mount(<CommunityWorkspace {...value} />);
  const tabs = dom.container.querySelectorAll('[role=tab]'); expect(tabs.length).toBe(5);
  await act(async () => tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
  expect(value.onSectionChange).toHaveBeenCalledWith('hall'); expect(value.onPrivacy).not.toHaveBeenCalled();
});
it('expired access hides old identities, source choices and preview', async () => {
  dom = await mount(<CommunityWorkspace {...props()} accessExpired section="share" sharePreview={preview}
    sources={{ items: [{ sourceRef: preview.sourceRef, sourceKind: 'achievement', group: 'level_journey', milestone: 20,
      value: 20, unit: 'Level', achievedAt: preview.card.achievedAt, published: false, revoked: false, blocked: null }], nextCursor: null }} />);
  expect(dom.container.textContent).not.toContain(preview.card.person.displayName);
  expect(dom.container.textContent).not.toContain(preview.sourceRef);
  expect(dom.container.querySelector('[data-workspace-state=access-expired]')).not.toBeNull();
});
