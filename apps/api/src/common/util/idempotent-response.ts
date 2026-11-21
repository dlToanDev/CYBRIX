import type { Response } from 'express';
import type { IdempotentResult } from './idempotency';

/** Đặt status theo kết quả đã lưu và header Idempotent-Replayed khi phát lại. */
export function sendIdempotent<T>(res: Response, r: IdempotentResult<T>): T {
  res.status(r.status);
  if (r.replayed) res.setHeader('Idempotent-Replayed', 'true');
  return r.body;
}
