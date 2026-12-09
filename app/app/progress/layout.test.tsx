import { afterEach, expect, it, vi } from 'vitest';
const access = vi.hoisted(() => vi.fn());
vi.mock('@/features/gamification/server/previewAccess', () => ({ personalPreviewAccess: access }));
vi.mock('@/features/gamification/components/ProgressChrome', () => ({ ProgressChrome: () => null }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));
import Layout from './layout';
afterEach(() => vi.clearAllMocks());
it('does not mount the shared progress Navbar for an unselected account', async () => {
  access.mockResolvedValue(null); await expect(Layout({ children: 'page' })).rejects.toThrow('NOT_FOUND');
});
it('binds the persistent progress layout to the verified owner without loading learning data', async () => {
  access.mockResolvedValue({ userId: 'owner' });
  expect((await Layout({ children: 'page' })).props).toEqual({ userId: 'owner', children: 'page' });
});
