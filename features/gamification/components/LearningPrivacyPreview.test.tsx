// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import type { PrivacyWorkspaceProps } from './PrivacyWorkspace';
const mocked = vi.hoisted(() => ({ api: { privacy: vi.fn(), adjustments: vi.fn(), setPrivacy: vi.fn() },
  latest: null as unknown, auth: null as null | ((event: string, session: unknown) => void) }));
vi.mock('../services/personalPreviewService', async original => ({ ...await original<typeof import('../services/personalPreviewService')>(),
  createPersonalPreviewService: () => mocked.api }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: {
  getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }),
  onAuthStateChange: (callback: typeof mocked.auth) => { mocked.auth = callback; return { data: { subscription: { unsubscribe() {} } } }; },
} }) }));
vi.mock('./PrivacyWorkspace', () => ({ PrivacyWorkspace: (props: PrivacyWorkspaceProps) => {
  mocked.latest = props; return <p>{props.accessExpired ? 'expired' : props.privacy?.version ?? 'empty'}</p>;
} }));
import { LearningPrivacyPreview } from './LearningPrivacyPreview';
const props = () => mocked.latest as PrivacyWorkspaceProps;
const initial = { version: 0, leaderboard: false, hall: false, activity: false, profile: false, autoShareTypes: [] };
let dom: Awaited<ReturnType<typeof mount>> | undefined;
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocked.api.privacy.mockResolvedValue(initial); mocked.api.adjustments.mockResolvedValue([]); });
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); });
it('cannot overwrite a confirmed consent write with an old refresh', async () => {
  dom = await mount(<LearningPrivacyPreview userId="owner" supportEmail={null} />);
  let resolve!: (data: typeof initial) => void;
  mocked.api.privacy.mockReturnValueOnce(new Promise(yes => { resolve = yes; }));
  await act(async () => { props().onReload(); });
  mocked.api.setPrivacy.mockResolvedValueOnce({ ...initial, version: 1, profile: true });
  await act(async () => { await props().onSave({ profile: true }, 0); });
  await act(async () => { resolve(initial); });
  expect(props().privacy?.version).toBe(1); expect(props().privacy?.profile).toBe(true);
});
it('clears privacy/history on auth switch and blocks a stale write', async () => {
  dom = await mount(<LearningPrivacyPreview userId="owner" supportEmail={null} />);
  const oldSave = props().onSave;
  await act(async () => { mocked.auth?.('SIGNED_OUT', null); });
  expect(props().accessExpired).toBe(true); expect(props().privacy).toBeNull(); expect(props().history).toBeNull();
  await expect(oldSave({ profile: true }, 0)).rejects.toThrow('Tài khoản');
  expect(mocked.api.setPrivacy).not.toHaveBeenCalled();
});
