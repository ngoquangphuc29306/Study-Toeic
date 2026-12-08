import { expect, it, vi } from 'vitest';
import AppPage from './page';
const redirect = vi.hoisted(() => vi.fn((href: string) => { throw new Error(`redirect:${href}`); }));
vi.mock('next/navigation', () => ({ redirect }));
vi.mock('./AppPageContent', () => ({ default: () => null }));

it('redirects the legacy game query before rendering dashboard data loaders', async () => {
  await expect(AppPage({ searchParams: Promise.resolve({ tab: 'games' }) })).rejects.toThrow('redirect:/app/games');
});
it('preserves other dashboard tabs', async () => {
  const page = await AppPage({ searchParams: Promise.resolve({ tab: 'flashcard' }) });
  expect(page).toBeTruthy();
});
