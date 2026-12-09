import { expect, it, vi } from 'vitest';
const access = vi.hoisted(() => vi.fn());
vi.mock('@/features/gamification/server/previewAccess', () => ({ personalPreviewAccess: access }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));
vi.mock('@/features/gamification/components/PersonalPreview', () => ({ PersonalPreview: () => null }));
import Page from './page';
it('does not render or expose a preview to an unselected account', async () => {
  access.mockResolvedValue(null);
  await expect(Page({ searchParams: Promise.resolve({}) })).rejects.toThrow('NOT_FOUND');
});
it('binds the preview to server-verified identity only', async () => {
  access.mockResolvedValue({ userId: 'verified-owner' });
  const page = await Page({ searchParams: Promise.resolve({}) });
  expect(page.props).toEqual({ userId: 'verified-owner', activityReference: null });
});
