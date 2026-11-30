import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { Errors } from '../../common/errors';

export const MAX_MENU_IMAGE_BYTES = 2 * 1024 * 1024;

/** Decode actual pixels and strip metadata; neither a MIME label nor a filename is trusted. */
export async function prepareMenuImage(value: string | null | undefined) {
  if (value === undefined) return {};
  if (value === null) return { imageData: null, imageKey: null };
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw Errors.unprocessable('MENU_IMAGE_INVALID', 'Chọn ảnh JPG, PNG hoặc WebP hợp lệ');
  const input = Buffer.from(match[2], 'base64');
  if (!input.length || input.length > MAX_MENU_IMAGE_BYTES || input.toString('base64') !== match[2])
    throw Errors.unprocessable('MENU_IMAGE_INVALID', 'Ảnh phải hợp lệ và không quá 2 MB');
  try {
    const pipeline = sharp(input, { limitInputPixels: 16_000_000, failOn: 'warning' });
    const metadata = await pipeline.metadata();
    if (metadata.format !== match[1] || (metadata.pages ?? 1) > 1)
      throw new Error('Unsupported image format');
    const imageData = await pipeline
      .rotate()
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    if (imageData.length > MAX_MENU_IMAGE_BYTES) throw new Error('Image too large');
    return {
      imageData: new Uint8Array(imageData),
      imageKey: createHash('sha256').update(imageData).digest('hex'),
    };
  } catch {
    throw Errors.unprocessable(
      'MENU_IMAGE_INVALID',
      'Không đọc được ảnh. Dùng JPG, PNG hoặc WebP tĩnh, tối đa 2 MB và 16 triệu điểm ảnh.',
    );
  }
}
