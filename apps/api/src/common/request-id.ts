import type { Request } from 'express';
import { ulid } from 'ulid';

const CLIENT_ID = /^[A-Za-z0-9._-]{1,64}$/;

/** Dùng X-Request-Id client gửi nếu hợp lệ, ngược lại sinh req_<ulid>. */
export function requestIdFrom(req: Request): string {
  const incoming = req.headers['x-request-id'];
  if (typeof incoming === 'string' && CLIENT_ID.test(incoming)) return incoming;
  return `req_${ulid()}`;
}
