import { randomBytes } from 'crypto';
import { decryptSecret, encryptSecret, maskSourceRef } from './secret-box';
describe('camera secret box', () => {
  const key = randomBytes(32).toString('base64');
  it('encrypts with unique nonce and authenticates ciphertext', () => {
    const plain = 'rtsp://name:private@camera.example/live?token=private';
    const encrypted = encryptSecret(plain, key);
    expect(encrypted).not.toContain('private');
    expect(encryptSecret(plain, key)).not.toBe(encrypted);
    expect(decryptSecret(encrypted, key)).toBe(plain);
    expect(() => decryptSecret(encrypted, randomBytes(32).toString('base64'))).toThrow();
    expect(() => decryptSecret(`${encrypted.slice(0, -3)}aaa`, key)).toThrow();
  });
  it('masks credentials, paths and query parameters', () => {
    expect(maskSourceRef('rtsp://a:private@camera.example/private?token=private', 'RTSP')).toBe(
      'rtsp://***@camera.example/…',
    );
    expect(maskSourceRef('/private/video.mp4', 'VIDEO_FILE')).toBe('video.mp4');
  });
});
