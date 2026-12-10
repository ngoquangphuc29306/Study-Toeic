// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { CommunityHighlights } from './CommunityHighlights';
import { activityFeedFixture, hallJourneyRecallCard, hallPopulatedFixture } from './__fixtures__/community.fixtures';

let dom: Awaited<ReturnType<typeof mount>> | undefined;
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); });
it('bounds preview sizes and includes learning journeys alongside leading achievements', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  dom = await mount(<CommunityHighlights hall={hallPopulatedFixture} activity={activityFeedFixture} errors={{ hall: null, activity: null }} onOpen={vi.fn()} />);
  const sections = dom.container.querySelectorAll('aside > section');
  expect(sections[0].querySelectorAll('li')).toHaveLength(3);
  expect(sections[0].textContent).toContain(hallJourneyRecallCard.person.displayName);
  expect(sections[1].querySelectorAll('li').length).toBeLessThanOrEqual(5);
});
it('hides stale cards on a failed refresh and exposes a route to retry', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  dom = await mount(<CommunityHighlights hall={hallPopulatedFixture} activity={activityFeedFixture} errors={{ hall: 'Unavailable', activity: 'Unavailable' }} onOpen={vi.fn()} />);
  expect(dom.container.querySelectorAll('li')).toHaveLength(0);
  expect(dom.container.querySelectorAll('[role="alert"]')).toHaveLength(2);
  expect(dom.container.querySelectorAll('button')).toHaveLength(2);
});
