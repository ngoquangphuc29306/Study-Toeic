// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import { loadedPersonalProgressFixture, badgeGroupFixtures, profileAppearanceFixture } from '../__fixtures__/personalProgress.fixtures';
import { pendingSessionResult, preLevelUpSessionResult } from '../__fixtures__/sessionResult.fixtures';
import type { PersonalWorkspaceProps } from './PersonalWorkspace';
const a = '11111111-1111-4111-8111-111111111111';
const b = '22222222-2222-4222-8222-222222222222';
const mocked = vi.hoisted(() => ({ factory: vi.fn(), latest: null as unknown, activeUser: '', auth: null as null | ((event: string, session: unknown) => void), toast: vi.fn() }));
vi.mock('../services/personalPreviewService', () => ({ createPersonalPreviewService: mocked.factory,
  PersonalPreviewAccessError: class PersonalPreviewAccessError extends Error {} }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: {
  getSession: async () => ({ data: { session: { user: { id: mocked.activeUser } } } }),
  onAuthStateChange: (callback: typeof mocked.auth) => { mocked.auth = callback; return { data: { subscription: { unsubscribe() {} } } }; },
} }) }));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ showToast: mocked.toast }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('./PersonalWorkspace', () => ({ PersonalWorkspace: (props: PersonalWorkspaceProps) => {
  mocked.latest = props; return <p>{props.accessExpired ? 'expired' : props.progress?.xp ?? 'loading'}</p>;
} }));
import { PersonalPreview } from './PersonalPreview';
const props = () => mocked.latest as PersonalWorkspaceProps;
const pending = <T,>() => { let resolve!: (value: T) => void; const promise = new Promise<T>(yes => { resolve = yes; }); return { promise, resolve }; };
function api() { return { progress: vi.fn().mockResolvedValue(loadedPersonalProgressFixture),
  badges: vi.fn().mockResolvedValue({ asOf: loadedPersonalProgressFixture.asOf, groups: badgeGroupFixtures, appearance: profileAppearanceFixture }),
  history: vi.fn().mockResolvedValue({ items: [], nextCursor: null }), activity: vi.fn(), goal: vi.fn(),
  preferences: vi.fn(), pause: vi.fn(), feedback: vi.fn().mockResolvedValue({ levels: [], badges: [], goals: [], reminder: false, statusChanged: false }) }; }
let dom: Awaited<ReturnType<typeof mount>> | undefined;
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.clearAllMocks(); mocked.factory.mockReset(); mocked.activeUser = a; });
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('clears personal values and ignores late reads after sign-out', async () => {
  const service = api(); const held = pending<typeof loadedPersonalProgressFixture>();
  service.progress.mockReturnValue(held.promise); mocked.factory.mockReturnValue(service);
  dom = await mount(<PersonalPreview userId={a} />);
  const oldSave = props().onSaveGoal;
  await act(async () => { mocked.auth?.('SIGNED_OUT', null); held.resolve(loadedPersonalProgressFixture); });
  expect(props().accessExpired).toBe(true);
  expect(props().progress).toBeNull(); expect(props().badges).toBeNull();
  await expect(oldSave({ periodKind: 'day', metric: 'active_minutes', target: 10, focus: null,
    repeatWeekly: false, action: 'set', expectedRevision: 0 })).rejects.toThrow();
  expect(service.goal).not.toHaveBeenCalled();
});
it('a new owner cannot receive the old owner delayed response', async () => {
  const serviceA = api(); const serviceB = api(); const held = pending<typeof loadedPersonalProgressFixture>();
  serviceA.progress.mockReturnValue(held.promise);
  serviceB.progress.mockResolvedValue({ ...loadedPersonalProgressFixture, xp: 999 });
  mocked.factory.mockImplementation(owner => owner === a ? serviceA : serviceB);
  dom = await mount(<PersonalPreview userId={a} />);
  mocked.activeUser = b;
  await dom.render(<PersonalPreview userId={b} />);
  await act(async () => { held.resolve(loadedPersonalProgressFixture); });
  expect(props().progress?.xp).toBe(999);
});
it('refreshing statistics does not silently change the goal form revision', async () => {
  const service = api(); mocked.factory.mockReturnValue(service);
  dom = await mount(<PersonalPreview userId={a} />);
  const initialRevision = props().progress!.dayGoal!.revision;
  service.progress.mockResolvedValue({ ...loadedPersonalProgressFixture, period: 'month',
    dayGoal: { ...loadedPersonalProgressFixture.dayGoal, revision: 99 } });
  await act(async () => { props().onPeriodChange('month'); });
  expect(props().progress?.dayGoal?.revision).toBe(99);
  expect(props().settingsProgress?.dayGoal?.revision).toBe(initialRevision);
  service.goal.mockRejectedValueOnce(new Error('VERSION_CONFLICT'));
  await act(async () => { await expect(props().onSaveGoal({ periodKind: 'day', metric: 'active_minutes', target: 15,
    focus: null, repeatWeekly: false, action: 'set', expectedRevision: initialRevision })).rejects.toThrow('VERSION_CONFLICT'); });
  expect(service.goal).toHaveBeenCalledTimes(1);
  expect(props().settingsProgress?.dayGoal?.revision).toBe(initialRevision);
});

it('ignores an old badge refresh after a preference save', async () => {
  const service = api(); mocked.factory.mockReturnValue(service);
  dom = await mount(<PersonalPreview userId={a} />);
  const oldData = props().badges!;
  const held = pending<typeof oldData>();
  service.badges.mockReturnValueOnce(held.promise);
  await act(async () => { props().onRetry(); });
  const saved = { ...oldData, appearance: { ...oldData.appearance, selectedBadges: ['saved'] } };
  service.preferences.mockResolvedValueOnce(saved);
  await act(async () => { await props().onSaveBadges(['saved']); });
  await act(async () => { held.resolve(oldData); });
  expect(props().badges?.appearance.selectedBadges).toEqual(['saved']);
});
it('serializes preference saves from separate forms', async () => {
  const service = api(); mocked.factory.mockReturnValue(service);
  dom = await mount(<PersonalPreview userId={a} />);
  const oldData = props().badges!; const held = pending<typeof oldData>();
  const lastData = { ...oldData, appearance: { ...oldData.appearance, selectedBadges: ['saved'], avatarFrame: 20 } };
  service.preferences.mockReturnValueOnce(held.promise).mockResolvedValueOnce(lastData);
  let first!: Promise<void>; let second!: Promise<void>;
  await act(async () => {
    first = props().onSaveBadges(['saved']);
    second = props().onSaveAppearance({ avatarFrame: 20, titleLevel: null, celebrationEnabled: true });
  });
  expect(service.preferences).toHaveBeenCalledTimes(1);
  await act(async () => { held.resolve(oldData); await first; await second; });
  expect(service.preferences).toHaveBeenCalledTimes(2);
  expect(props().badges?.appearance).toMatchObject({ selectedBadges: ['saved'], avatarFrame: 20 });
});
it('resumes pending activity polling when returning to a visible tab', async () => {
  vi.useFakeTimers();
  const visible = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  const service = api(); mocked.factory.mockReturnValue(service);
  service.activity.mockResolvedValueOnce(pendingSessionResult).mockResolvedValue(preLevelUpSessionResult);
  dom = await mount(<PersonalPreview userId={a} activityReference={pendingSessionResult.reference} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(service.activity).toHaveBeenCalledTimes(1);
  visible.mockReturnValue('visible');
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  expect(service.activity).toHaveBeenCalledTimes(2);
  expect(props().activity?.status).toBe('confirmed');
});
