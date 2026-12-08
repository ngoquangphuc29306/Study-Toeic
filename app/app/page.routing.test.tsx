import { expect, it, vi } from 'vitest';
import AppPage from './page';
import config from '../../next.config';
vi.mock('./AppPageContent', () => ({ default: () => null }));

it('redirects only the legacy games query before page rendering', async () => {
  expect(await config.redirects!()).toEqual([{
    source: '/app',
    has: [{ type: 'query', key: 'tab', value: 'games' }],
    destination: '/app/games',
    permanent: false,
  }]);
});
it('preserves the client shell for the other dashboard tabs', () => {
  expect(AppPage()).toBeTruthy();
});
it('returns the auth-neutral shell synchronously', () => {
  expect(AppPage()).not.toBeInstanceOf(Promise);
});
