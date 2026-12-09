// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
const mocked = vi.hoisted(() => ({ enabled: false, load: vi.fn() }));
vi.mock('./LearningRollout', () => ({ useLearningRollout: () => ({ enabled: mocked.enabled, ownerId: 'owner' }) }));
vi.mock('../hooks/useLearningSessionResult', () => ({ useLearningSessionResult: mocked.load }));
vi.mock('./SessionResult', () => ({ SessionResult: () => <p>Confirmed summary</p> }));
import { LearningSessionOutcome } from './LearningSessionOutcome';
let dom: Awaited<ReturnType<typeof mount>> | undefined;
afterEach(async () => { await dom?.unmount(); dom = undefined; mocked.enabled = false; vi.clearAllMocks(); vi.unstubAllGlobals(); });
it('does not mount result processing for legacy users', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  dom = await mount(<LearningSessionOutcome kind="game" reference="source" />);
  expect(mocked.load).not.toHaveBeenCalled();
  expect(dom.container.textContent).toBe('');
});
it('does not show confirmed XP while any source save is still unknown', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); mocked.enabled = true;
  dom = await mount(<LearningSessionOutcome kind="synonym" reference={null} sourcePending />);
  expect(dom.container.querySelector('[role=status]')).not.toBeNull();
  expect(mocked.load).not.toHaveBeenCalled();
});
