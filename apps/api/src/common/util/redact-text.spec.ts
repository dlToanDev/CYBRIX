import { redact } from './redact';
import { redactText } from './redact-text';
describe('producer diagnostics redaction', () => {
  it.each([
    '{"password":"WORKER_PRIVATE"}',
    "'access_token': 'WORKER_PRIVATE'",
    'postgresql://worker:WORKER_PRIVATE@db/app',
    'rtsp://worker:WORKER_PRIVATE@camera/live?token=WORKER_PRIVATE',
    'Bearer WORKER_PRIVATE',
  ])('removes credential in %s', (raw) => {
    expect(redactText(raw)).not.toContain('WORKER_PRIVATE');
  });
  it('sanitizes nested array strings without losing useful diagnostics', () => {
    expect(
      redact({
        results: [{ detail: 'failed Bearer WORKER_PRIVATE', password: 'WORKER_PRIVATE' }],
        status: 'FAILED',
      }),
    ).toEqual({
      results: [{ detail: 'failed Bearer [REDACTED]', password: '[REDACTED]' }],
      status: 'FAILED',
    });
  });
});
