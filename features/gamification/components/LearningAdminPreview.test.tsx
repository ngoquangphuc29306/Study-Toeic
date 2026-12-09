// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import type { AchievementAdminPanelProps } from './AchievementAdminPanel';
const mocked = vi.hoisted(() => ({ api: { inspect: vi.fn(), previewAdjustment: vi.fn(), applyAdjustment: vi.fn() },
  latest: null as unknown, auth: null as null | ((event: string, session: unknown) => void) }));
vi.mock('../services/personalPreviewService', async original => ({ ...await original<typeof import('../services/personalPreviewService')>(),
  createPersonalPreviewService: () => mocked.api }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: {
  getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }),
  onAuthStateChange: (callback: typeof mocked.auth) => { mocked.auth = callback; return { data: { subscription: { unsubscribe() {} } } }; },
} }) }));
vi.mock('./AchievementAdminPanel', () => ({ AchievementAdminPanel: (props: AchievementAdminPanelProps) => {
  mocked.latest = props; return <p>{props.accountSummary?.totalXp ?? 'empty'}</p>;
} }));
import { LearningAdminPreview } from './LearningAdminPreview';
const props = () => mocked.latest as AchievementAdminPanelProps;
const change = { subjectId: 'subject', objectKind: 'receipt' as const, objectId: 'source', action: 'exclude' as const, reason: 'Confirmed source' };
let dom: Awaited<ReturnType<typeof mount>> | undefined;
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocked.api.inspect.mockResolvedValue({ subjectId: 'subject', summary: { sourceVersion: 1, totalXp: 4, level: 1, activeMs: 0, learningDays: 0 }, adjustments: [] });
  mocked.api.previewAdjustment.mockResolvedValue({ ...change, expectedVersion: 1, expectedFingerprint: '0'.repeat(32), before: { totalXp: 4 }, after: { totalXp: 3 } });
});
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); });
it('retains the exact request key across an unknown write outcome', async () => {
  dom = await mount(<LearningAdminPreview userId="owner" />);
  await act(async () => { await props().onInspect('subject'); });
  const preview = await props().onPreview(change);
  mocked.api.applyAdjustment.mockRejectedValueOnce(new Error('Network lost')).mockResolvedValueOnce({ adjustmentId: 'done' });
  await act(async () => { await expect(props().onApply(preview.token)).rejects.toThrow('Network lost'); });
  const retry = await props().onPreview(change);
  expect(retry.token).toBe(preview.token);
  await act(async () => { await props().onApply(retry.token); });
  expect(mocked.api.applyAdjustment.mock.calls[0]).toEqual(mocked.api.applyAdjustment.mock.calls[1]);
  expect(mocked.api.previewAdjustment).toHaveBeenCalledTimes(1);
});
it('removes inspected data and blocks old callbacks on account switch', async () => {
  dom = await mount(<LearningAdminPreview userId="owner" />);
  await act(async () => { await props().onInspect('subject'); });
  const oldInspect = props().onInspect;
  await act(async () => { mocked.auth?.('SIGNED_OUT', null); });
  expect(props().accountSummary).toBeNull(); expect(props().history).toEqual([]);
  await expect(oldInspect('subject')).rejects.toThrow('Tài khoản');
  expect(mocked.api.inspect).toHaveBeenCalledTimes(1);
});
