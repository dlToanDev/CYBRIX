import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { basename } from 'path';

function secretKey(raw?: string): Buffer {
  const key = Buffer.from(raw ?? process.env.CAMERA_SECRET_KEY ?? '', 'base64');
  if (key.length !== 32) throw new Error('CAMERA_SECRET_KEY must be a base64-encoded 32-byte key');
  return key;
}
export function encryptSecret(plain: string, key?: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secretKey(key), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [
    'v1',
    iv.toString('base64'),
    cipher.getAuthTag().toString('base64'),
    encrypted.toString('base64'),
  ].join('.');
}
export function decryptSecret(blob: string, key?: string): string {
  try {
    const [version, iv, tag, ciphertext, extra] = blob.split('.');
    if (version !== 'v1' || !iv || !tag || !ciphertext || extra) throw new Error();
    const decipher = createDecipheriv('aes-256-gcm', secretKey(key), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString(
      'utf8',
    );
  } catch {
    throw new Error('Unable to decrypt camera source');
  }
}
export function maskSourceRef(source: string, type: string): string {
  if (type === 'SIMULATED') return 'SIMULATED';
  if (type !== 'RTSP') return basename(source.replace(/\\/g, '/')).split('?')[0];
  try {
    return `rtsp://***@${new URL(source).host}/…`;
  } catch {
    return 'rtsp://***';
  }
}
