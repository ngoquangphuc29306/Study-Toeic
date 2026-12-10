// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '@/features/synonym-practice/components/test-utils/dom';
import type { CommunityWorkspaceProps } from './CommunityWorkspace';
import { leaderboardDistinctPodiumFixture as board, sharePreviewStandardFixture as preview } from './__fixtures__/community.fixtures';
const mock = vi.hoisted(() => ({ factory: vi.fn(), props: null as unknown, auth: null as null | ((event: string, session: unknown) => void), toast: vi.fn() }));
vi.mock('../services/communityService', () => ({ createCommunityService: mock.factory }));
vi.mock('../services/personalPreviewService', () => ({ PersonalPreviewAccessError: class extends Error {} }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: {
  getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }),
  onAuthStateChange: (callback: typeof mock.auth) => { mock.auth = callback; return { data: { subscription: { unsubscribe() {} } } }; },
} }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ showToast: mock.toast }) }));
vi.mock('./CommunityWorkspace', () => ({ CommunityWorkspace: (props: CommunityWorkspaceProps) => { mock.props = props; return <div />; } }));
import { CommunityPreview } from './CommunityPreview';
const props = () => mock.props as CommunityWorkspaceProps;
let dom: Awaited<ReturnType<typeof mount>> | undefined;
let service: ReturnType<typeof makeService>;
function makeService() { return { leaderboard: vi.fn().mockResolvedValue(board), profile: vi.fn(),
  activity: vi.fn(), hall: vi.fn(), sources: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
  preview: vi.fn().mockResolvedValue(preview), publish: vi.fn(), revoke: vi.fn(), share: vi.fn() }; }
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.clearAllMocks(); service = makeService(); mock.factory.mockReturnValue(service); });
afterEach(async () => { await dom?.unmount(); dom = undefined; vi.unstubAllGlobals(); });
const pending = <T,>() => { let resolve!: (value: T) => void; const promise = new Promise<T>(yes => { resolve = yes; }); return { promise, resolve }; };
it('clears identity and ignores responses and mutations after account change', async () => {
  const held = pending<typeof board>(); service.leaderboard.mockReturnValue(held.promise);
  dom = await mount(<CommunityPreview userId="owner" />);
  const oldPublish = props().onPublish;
  await act(async () => { mock.auth?.('SIGNED_OUT', null); held.resolve(board); });
  expect(props().accessExpired).toBe(true); expect(props().leaderboard).toBeNull(); expect(props().sources).toBeNull();
  await expect(oldPublish(preview)).rejects.toThrow(); expect(service.publish).not.toHaveBeenCalled();
});
it('ignores a delayed old filter response', async () => {
  const held = pending<typeof board>(); service.leaderboard.mockReturnValueOnce(held.promise).mockResolvedValue({ ...board, criterion: 'time' });
  dom = await mount(<CommunityPreview userId="owner" />);
  await act(async () => props().onFilter('time', 'week'));
  await act(async () => held.resolve(board));
  expect(props().leaderboard?.criterion).toBe('time');
});
it('does not merge pages from a different leaderboard generation', async () => {
  service.leaderboard.mockResolvedValueOnce({ ...board, nextCursor: '20' }).mockResolvedValueOnce({ ...board, generation: board.generation + 1, entries: [] });
  dom = await mount(<CommunityPreview userId="owner" />);
  await act(async () => props().onMore());
  expect(props().leaderboard?.status).toBe('updating'); expect(props().leaderboard?.entries).toEqual([]);
});
it('keeps failed share preview and never claims a successful publish', async () => {
  service.publish.mockRejectedValue(new Error('retry'));
  dom = await mount(<CommunityPreview userId="owner" />);
  await act(async () => { props().onSectionChange('share'); });
  await act(async () => props().onPreview(preview));
  await act(async () => { await expect(props().onPublish(preview)).rejects.toThrow('retry'); });
  expect(props().sharePreview).toEqual(preview); expect(mock.toast).not.toHaveBeenCalled();
});
it('private profile is a resource error and does not expire viewer access', async () => {
  service.profile.mockRejectedValue(new Error('Nội dung riêng tư'));
  dom = await mount(<CommunityPreview userId="owner" />);
  await act(async () => props().onSectionChange('profile'));
  expect(props().accessExpired).toBe(false); expect(props().errors.profile).toContain('riêng tư');
});
it('does not wait for sidebar data or reload it when ranking filters change', async () => {
  const held = pending<{ asOf: string; leaders: []; journeys: []; records: []; nextCursor: null }>();
  service.hall.mockReturnValue(held.promise);
  service.activity.mockRejectedValue(new Error('Sidebar unavailable'));
  dom = await mount(<CommunityPreview userId="owner" />);
  expect(props().loading).toBe(false);
  expect(props().leaderboard).toEqual(board);
  expect(props().hall).toBeNull();
  await act(async () => props().onFilter('time', 'month'));
  expect(service.hall).toHaveBeenCalledTimes(1);
  expect(service.activity).toHaveBeenCalledTimes(1);
  expect(props().errors.activity).toBe('Sidebar unavailable');
  await act(async () => held.resolve({ asOf: '2026-12-10', leaders: [], journeys: [], records: [], nextCursor: null }));
  expect(props().hall?.leaders).toEqual([]);
});
it('discards sidebar responses after account changes', async () => {
  const held = pending<{ asOf: string; items: []; nextCursor: null }>();
  service.activity.mockReturnValue(held.promise);
  dom = await mount(<CommunityPreview userId="owner" />);
  await act(async () => { mock.auth?.('SIGNED_OUT', null); held.resolve({ asOf: '2026-12-10', items: [], nextCursor: null }); });
  expect(props().accessExpired).toBe(true);
  expect(props().activity).toBeNull();
});
