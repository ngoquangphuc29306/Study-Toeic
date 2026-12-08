import sharp from 'sharp';

export function createAvatarThumbnail(bytes: Buffer): Promise<Buffer> {
  return sharp(bytes, { limitInputPixels: 25_000_000 }).rotate()
    .resize(128, 128, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
}
