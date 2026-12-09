import { expect, it, vi } from 'vitest';
const mocked = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock('@/features/gamification/server/previewAccess', () => ({ personalPreviewAccess: mocked.access }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));
vi.mock('@/features/gamification/components/LearningAdminPreview', () => ({ LearningAdminPreview: () => null }));
import Page from './page';
it('requires both selected account and explicit server administrator permission', async () => {
  mocked.access.mockResolvedValue(null);
  await expect(Page()).rejects.toThrow('NOT_FOUND');
  expect(mocked.rpc).not.toHaveBeenCalled();
  mocked.access.mockResolvedValue({ userId: 'owner', client: { rpc: mocked.rpc } });
  mocked.rpc.mockResolvedValueOnce({ data: false }).mockResolvedValueOnce({ data: true });
  await expect(Page()).rejects.toThrow('NOT_FOUND');
  expect((await Page()).props).toEqual({ userId: 'owner' });
});
