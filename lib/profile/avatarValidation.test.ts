import { expect, it } from 'vitest';
import { buildAvatarPath } from './avatarValidation';
it('versions every upload so other players see replacements without reusing a cached URL', () => {
  const user = '11111111-1111-4111-8111-111111111111';
  const a = buildAvatarPath(user, 'image/jpeg');
  const b = buildAvatarPath(user, 'image/jpeg');
  expect(a).toMatch(new RegExp(`^${user}/avatar-[0-9a-f-]{36}\\.jpg$`));
  expect(b).not.toBe(a);
});
