import { ApiError, apiFetch } from './client';
import { stubFetch } from '../test/render';

describe('apiFetch', () => {
  beforeEach(() => {
    document.cookie = 'cg_csrf=csrf-abc; path=/';
  });

  it('gửi credentials include và JSON body; không gắn CSRF cho GET', async () => {
    const { calls } = stubFetch({ 'GET /api/v1/users': () => ({ status: 200, body: { items: [] } }) });
    await apiFetch('/users');
    expect(calls[0].init?.credentials).toBe('include');
    expect(new Headers(calls[0].init?.headers).get('X-CSRF-Token')).toBeNull();
  });

  it('gắn X-CSRF-Token từ cookie cg_csrf và Idempotency-Key cho method ghi', async () => {
    const { calls } = stubFetch({ 'POST /api/v1/x': () => ({ status: 201, body: { ok: true } }) });
    await apiFetch('/x', { method: 'POST', json: { a: 1 }, idempotencyKey: 'key-12345678' });
    const h = new Headers(calls[0].init?.headers);
    expect(h.get('X-CSRF-Token')).toBe('csrf-abc');
    expect(h.get('Idempotency-Key')).toBe('key-12345678');
    expect(h.get('Content-Type')).toBe('application/json');
    expect(calls[0].init?.body).toBe('{"a":1}');
  });

  it('ném ApiError {status, code, message, requestId} khi lỗi', async () => {
    stubFetch({ 'GET /api/v1/y': () => ({ status: 403, body: { error: { code: 'FORBIDDEN', message: 'Không có quyền', requestId: 'req_1' } } }) });
    await expect(apiFetch('/y')).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN', message: 'Không có quyền', requestId: 'req_1' });
    await expect(apiFetch('/y')).rejects.toBeInstanceOf(ApiError);
  });

  it('204 trả undefined', async () => {
    stubFetch({ 'POST /api/v1/z': () => ({ status: 204 }) });
    await expect(apiFetch('/z', { method: 'POST' })).resolves.toBeUndefined();
  });
});
