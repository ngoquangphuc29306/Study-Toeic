import sharp from 'sharp';
import { expect, it } from 'vitest';
import { createAvatarThumbnail } from './avatarThumbnail';

it('produces a small 128px WebP without altering the original', async () => {
  const original = await sharp({ create: { width: 1706, height: 2560, channels: 3, background: '#ec4899' } }).jpeg().toBuffer();
  const copy = Buffer.from(original);
  const small = await createAvatarThumbnail(original);
  const meta = await sharp(small).metadata();
  expect(meta).toMatchObject({ width: 128, height: 128, format: 'webp' });
  expect(small.byteLength).toBeLessThan(original.byteLength);
  expect(original.equals(copy)).toBe(true);
});
it('rejects malformed image bytes', async () => {
  await expect(createAvatarThumbnail(Buffer.from('not an image'))).rejects.toThrow();
});
