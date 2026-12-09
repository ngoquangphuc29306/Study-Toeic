// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { LearningRolloutProvider, useLearningRollout } from './LearningRollout';
import { useStudyTime } from '../hooks/useStudyTime';
const mocked = vi.hoisted(() => ({ session: vi.fn(), subscribe: vi.fn(), rpc: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: {
  getSession: mocked.session, onAuthStateChange: mocked.subscribe,
}, rpc: mocked.rpc }) }));
let authChanged: (event: string, session: { user: { id: string } } | null) => void;
const cleanups: Array<() => Promise<void>> = [];
function Probe() {
  const access = useLearningRollout();
  useStudyTime('toeic', 'attempt', 'reading');
  return <output>{access.enabled ? access.ownerId : 'disabled'}</output>;
}
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocked.rpc.mockReset().mockResolvedValue({ data: null });
  mocked.session.mockResolvedValue({ data: { session: { user: { id: 'owner-a' } } } });
  mocked.subscribe.mockImplementation(callback => {
    authChanged = callback;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
  vi.unstubAllGlobals();
});
it('enables real lesson tracking only after server admission and clears on owner change', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200,
    json: async () => ({ ownerId: 'owner-a', data: { enabled: true } }) }));
  const dom = await mount(<LearningRolloutProvider><Probe /></LearningRolloutProvider>);
  cleanups.push(dom.unmount);
  expect(dom.container.textContent).toBe('owner-a');
  expect(mocked.rpc).toHaveBeenCalledWith('open_study_session', expect.objectContaining({ p_feature: 'toeic' }));
  await act(async () => { authChanged('SIGNED_IN', { user: { id: 'owner-b' } }); });
  expect(dom.container.textContent).toBe('disabled');
  await act(async () => { authChanged('SIGNED_OUT', null); });
  expect(dom.container.textContent).toBe('disabled');
});
it('keeps legacy lessons off when admission is denied or its owner does not match', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200,
    json: async () => ({ ownerId: 'somebody-else', data: { enabled: true } }) }));
  const dom = await mount(<LearningRolloutProvider><Probe /></LearningRolloutProvider>);
  cleanups.push(dom.unmount);
  expect(dom.container.textContent).toBe('disabled');
  expect(mocked.rpc).not.toHaveBeenCalled();
});
it('recovers a transient admission failure when connectivity returns', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ ok: true, status: 200,
    json: async () => ({ ownerId: 'owner-a', data: { enabled: true } }) });
  vi.stubGlobal('fetch', fetch);
  const dom = await mount(<LearningRolloutProvider><Probe /></LearningRolloutProvider>);
  cleanups.push(dom.unmount);
  expect(dom.container.textContent).toBe('disabled');
  expect(mocked.rpc).not.toHaveBeenCalled();
  await act(async () => { window.dispatchEvent(new Event('online')); });
  expect(dom.container.textContent).toBe('owner-a');
});
