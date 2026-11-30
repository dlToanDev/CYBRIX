import { redact } from './redact';

describe('redact', () => {
  it('thay giá trị key nhạy cảm bằng [REDACTED], đệ quy', () => {
    expect(redact({ password: 'x', nested: { apiToken: 't' }, ok: 1 })).toEqual({
      password: '[REDACTED]',
      nested: { apiToken: '[REDACTED]' },
      ok: 1,
    });
  });

  it('bao phủ secret, cookie, authorization, csrf, card, newPassword', () => {
    const out = redact({
      clientSecret: 's',
      Cookie: 'c',
      authorization: 'Bearer x',
      csrfToken: 'y',
      cardNumber: '4111',
      newPassword: 'p',
    }) as Record<string, unknown>;
    expect(Object.values(out).every((v) => v === '[REDACTED]')).toBe(true);
  });

  it('xử lý mảng và không mutate input', () => {
    const input = { items: [{ token: 'a', name: 'n' }] };
    const out = redact(input);
    expect(out).toEqual({ items: [{ token: '[REDACTED]', name: 'n' }] });
    expect(input.items[0].token).toBe('a');
  });

  it('che các trường CCCD và số định danh trong metadata lồng nhau', () => {
    expect(
      redact({
        citizenId: '000000001234',
        nested: { CCCD: '000000005678', national_id: '000000009999' },
        name: 'Khách demo',
      }),
    ).toEqual({
      citizenId: '[REDACTED]',
      nested: { CCCD: '[REDACTED]', national_id: '[REDACTED]' },
      name: 'Khách demo',
    });
  });

  it('giữ nguyên giá trị nguyên thủy, null, Date', () => {
    const d = new Date('2026-01-01T00:00:00Z');
    expect(redact(5)).toBe(5);
    expect(redact(null)).toBeNull();
    expect(redact({ at: d })).toEqual({ at: d.toISOString() });
  });
});
