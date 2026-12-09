// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { pendingSessionResult, preLevelUpSessionResult } from '../__fixtures__/sessionResult.fixtures';
const mocked = vi.hoisted(() => ({ load: vi.fn(), feedback: vi.fn(), toast: vi.fn() }));
vi.mock('../services/gamificationService', () => ({ loadLearningSessionResult: mocked.load }));
vi.mock('../services/personalPreviewService', () => ({ createPersonalPreviewService: () => ({ feedback: mocked.feedback }) }));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ showToast: mocked.toast }) }));
import { useLearningSessionResult } from './useLearningSessionResult';
const reference = pendingSessionResult.reference;
function Probe({ owner = 'a', enabled = true }: { owner?: string; enabled?: boolean }) {
  const result = useLearningSessionResult('game', reference, owner, enabled);
  return <output>{result?.status ?? 'off'}</output>;
}
let dom: Awaited<ReturnType<typeof mount>> | undefined;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.clearAllMocks(); mocked.load.mockReset();
  mocked.feedback.mockResolvedValue({ levels: [], badges: [], goals: [], reminder: false, statusChanged: false });
});
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it('leaves legacy results unchanged', async () => {
  dom = await mount(<Probe enabled={false} />);
  expect(mocked.load).not.toHaveBeenCalled();
  expect(dom.container.textContent).toBe('off');
});
it('polls pending to confirmed and only then claims feedback', async () => {
  vi.useFakeTimers();
  mocked.load.mockResolvedValueOnce({ ...pendingSessionResult, feedbackReference: null })
    .mockResolvedValueOnce({ ...preLevelUpSessionResult, reference, feedbackReference: reference });
  dom = await mount(<Probe />);
  expect(dom.container.textContent).toBe('pending');
  expect(mocked.feedback).not.toHaveBeenCalled();
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(dom.container.textContent).toBe('confirmed');
  expect(mocked.feedback).toHaveBeenCalledWith('results', reference);
});
it('discards a late result from the outgoing owner', async () => {
  let finish!: (value: unknown) => void;
  mocked.load.mockReturnValueOnce(new Promise(yes => { finish = yes; })).mockResolvedValue({ ...pendingSessionResult, feedbackReference: null });
  dom = await mount(<Probe />);
  await dom.render(<Probe owner="b" />);
  await act(async () => { finish({ ...preLevelUpSessionResult, reference, feedbackReference: reference }); });
  expect(dom.container.textContent).toBe('pending');
  expect(mocked.feedback).not.toHaveBeenCalled();
});
it('keeps confirmed XP when the optional celebration claim fails', async () => {
  mocked.load.mockResolvedValue({ ...preLevelUpSessionResult, reference, feedbackReference: reference });
  mocked.feedback.mockRejectedValueOnce(new Error('offline'));
  dom = await mount(<Probe />);
  expect(dom.container.textContent).toBe('confirmed');
});
it('waits until the result screen is visible before consuming feedback', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  mocked.load.mockResolvedValue({ ...preLevelUpSessionResult, reference, feedbackReference: reference });
  dom = await mount(<Probe />);
  expect(mocked.feedback).not.toHaveBeenCalled();
  visibility.mockReturnValue('visible');
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  expect(mocked.feedback).toHaveBeenCalledWith('results', reference);
});
