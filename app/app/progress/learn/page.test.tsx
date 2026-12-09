import { expect, it, vi } from 'vitest';
const access = vi.hoisted(() => vi.fn());
vi.mock('@/features/gamification/server/previewAccess', () => ({ personalPreviewAccess: access }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));
vi.mock('@/features/gamification/components/PrivateFlashcardPreview', () => ({ PrivateFlashcardPreview: () => null }));
import Page from './page';
it('keeps the lesson closed unless the server verifies a selected account', async () => {
  access.mockResolvedValue(null);
  await expect(Page()).rejects.toThrow('NOT_FOUND');
  access.mockResolvedValue({ userId: 'verified-owner' });
  expect((await Page()).props).toEqual({ userId: 'verified-owner' });
});
