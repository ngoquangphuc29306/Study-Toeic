import { describe, expect, it } from 'vitest';
import { getSafeRedirectPath } from './safe-redirect';

describe('auth destinations', () => {
  it.each([null, '', 'https://evil.test', '//evil.test', '/\\evil.test', '/\n/evil.test', '/\t/evil.test'])('rejects %j', (path) => {
    expect(getSafeRedirectPath(path)).toBe('/app');
  });

  it('preserves a learning destination with query and fragment', () => {
    expect(getSafeRedirectPath('/app?tab=toeic#review')).toBe('/app?tab=toeic#review');
  });
});
