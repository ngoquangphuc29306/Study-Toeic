// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { useGamificationProgress } from './useGamificationProgress';
const load = vi.hoisted(() => vi.fn());
vi.mock('../services/gamificationService', () => ({ loadActivityResult: load }));
let dom: Awaited<ReturnType<typeof mount>>;
afterEach(async () => { await dom?.unmount(); vi.unstubAllGlobals(); });
it('keeps legacy result consumers closed unless explicitly enabled', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  function Legacy() { const result = useGamificationProgress('receipt', 'owner'); return <p>{result ? 'unexpected' : 'closed'}</p>; }
  dom = await mount(<Legacy />);
  expect(load).not.toHaveBeenCalled();
  expect(dom.container.textContent).toBe('closed');
});
