// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '../components/test-utils/dom';
const mocked = vi.hoisted(() => ({ read: vi.fn(), flush: vi.fn() }));
vi.mock('../services/synonymReceiptService', () => ({ getSynonymReceiptProgress: mocked.read,
  flushSynonymReceipts: mocked.flush, SYNONYM_RECEIPTS_CHANGED: 'receipts-test' }));
import { useSynonymReceiptProgress } from './useSynonymReceiptProgress';
function Probe({ owner = 'a', enabled = true }: { owner?: string; enabled?: boolean }) {
  const result = useSynonymReceiptProgress(owner, ['key'], enabled);
  return <output>{result.pending ? 'pending' : result.receipts.join(',')}</output>;
}
let dom: Awaited<ReturnType<typeof mount>> | undefined;
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.clearAllMocks(); vi.unstubAllGlobals(); });
it('waits for source acknowledgements and never carries the previous owner receipts', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocked.flush.mockResolvedValue(undefined);
  mocked.read.mockReturnValue({ receipts: [], pending: true, unavailable: false });
  dom = await mount(<Probe />);
  expect(dom.container.textContent).toBe('pending');
  mocked.read.mockReturnValue({ receipts: ['receipt-a'], pending: false, unavailable: false });
  await act(async () => { window.dispatchEvent(new CustomEvent('receipts-test', { detail: { ownerId: 'a' } })); });
  expect(dom.container.textContent).toBe('receipt-a');
  mocked.read.mockReturnValue({ receipts: [], pending: true, unavailable: false });
  await dom.render(<Probe owner="b" />);
  expect(dom.container.textContent).toBe('pending');
  const count = mocked.read.mock.calls.length;
  await act(async () => { window.dispatchEvent(new CustomEvent('receipts-test', { detail: { ownerId: 'a' } })); });
  expect(mocked.read.mock.calls).toHaveLength(count);
});
