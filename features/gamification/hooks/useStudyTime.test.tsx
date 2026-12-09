// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { useStudyTime } from './useStudyTime';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc }) }));
const cleanups: Array<() => Promise<void>> = [];
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  rpc.mockReset().mockImplementation(async (name: string, args: Record<string, unknown>) => ({
    data: name === 'open_study_session'
      ? { sessionId: args.p_client_session_key, lastSequence: 0, controlVersion: 0 }
      : { ackSequence: args.p_sequence, controlVersion: 0 },
    error: null,
  }));
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});
function Harness({ source }: { source: string | null }) {
  useStudyTime('toeic', source, 'reading', 'owner', false, true);
  return null;
}
it('does not open or checkpoint a session in legacy callers by default', async () => {
  function Legacy() { useStudyTime('toeic', 'lesson', 'reading', 'owner'); return null; }
  const dom = await mount(<Legacy />);
  cleanups.push(dom.unmount);
  expect(rpc).not.toHaveBeenCalled();
});
it('uses a fresh server session when the same lesson is opened again', async () => {
  const dom = await mount(<Harness source="lesson" />);
  cleanups.push(dom.unmount);
  await dom.render(<Harness source={null} />);
  await dom.render(<Harness source="lesson" />);
  const opens = rpc.mock.calls.filter(([name]) => name === 'open_study_session');
  expect(opens).toHaveLength(2);
  expect(opens[1][1].p_client_session_key).not.toBe(opens[0][1].p_client_session_key);
});
it('drains a closing checkpoint after an in-flight request finishes', async () => {
  let resolve!: (value: unknown) => void;
  const pending = new Promise(yes => { resolve = yes; });
  const ordinary = rpc.getMockImplementation()!;
  let held = false;
  rpc.mockImplementation((name, args) => {
    if (name === 'checkpoint_study_session' && !held) { held = true; return pending; }
    return ordinary(name, args);
  });
  const dom = await mount(<Harness source="lesson" />);
  await dom.unmount();
  await act(async () => {
    resolve({ data: { ackSequence: 1, controlVersion: 0 }, error: null });
    await pending;
  });
  const checkpoints = rpc.mock.calls.filter(([name]) => name === 'checkpoint_study_session');
  expect(checkpoints).toHaveLength(2);
  expect(checkpoints[1][1].p_state.end).toBe(true);
});
it('sends a rate boundary for a manually started lesson player', async () => {
  const dom = await mount(<Harness source="lesson" />);
  cleanups.push(dom.unmount);
  const audio = document.createElement('audio');
  audio.setAttribute('data-learning-audio', '');
  document.body.append(audio);
  try {
    await act(async () => {
      audio.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      audio.dispatchEvent(new Event('play'));
    });
    await act(async () => {
      audio.playbackRate = 2;
      audio.dispatchEvent(new Event('ratechange'));
    });
    const checkpoints = rpc.mock.calls.filter(([name]) => name === 'checkpoint_study_session');
    expect(checkpoints.some(([, args]) => args.p_state.rate === 2)).toBe(true);
  } finally { audio.remove(); }
});
