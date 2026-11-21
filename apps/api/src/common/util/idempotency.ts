import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { sha256 } from '../crypto';
import { Errors } from '../errors';
import { stableStringify } from './stable-json';

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;

export interface IdempotentResult<T> {
  status: number;
  body: T;
  replayed: boolean;
}

export function requireIdempotencyKey(key: string | undefined): string {
  if (!key) throw Errors.badRequest('IDEMPOTENCY_KEY_REQUIRED', 'Thiếu header Idempotency-Key');
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) throw Errors.badRequest('IDEMPOTENCY_KEY_INVALID', 'Idempotency-Key phải gồm 8–128 ký tự [A-Za-z0-9_.:-]');
  return key;
}

@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Chạy `run` đúng một lần cho mỗi (scope, key):
   * - key đã có + cùng hash body → trả response đã lưu (replayed)
   * - key đã có + khác hash → 422 IDEMPOTENCY_KEY_REUSED
   * - `run` và bản ghi idempotency nằm trong CÙNG transaction; race 2 request cùng key → bên thua
   *   gặp unique violation (sau khi bên thắng commit) và đọc lại bản ghi.
   * `body` trả về phải JSON-safe (không BigInt).
   */
  async withIdempotency<T>(
    scope: string,
    rawKey: string | undefined,
    requestBody: unknown,
    run: (tx: Prisma.TransactionClient) => Promise<{ status: number; body: T }>,
  ): Promise<IdempotentResult<T>> {
    const key = requireIdempotencyKey(rawKey);
    const requestHash = sha256(stableStringify(requestBody));

    const existing = await this.replay<T>(scope, key, requestHash);
    if (existing) return existing;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const result = await run(tx);
        await tx.idempotencyRecord.create({
          data: { scope, key, requestHash, responseStatus: result.status, responseBody: result.body as Prisma.InputJsonValue },
        });
        return { ...result, replayed: false };
      });
    } catch (e) {
      // Bên thua race cùng key có thể lỗi ở unique violation HOẶC ở kiểm tra nghiệp vụ (vd. STATION_BUSY vì bên thắng
      // đã tạo xong). Nếu bản ghi idempotency đã có → phát lại kết quả của bên thắng.
      const again = await this.replay<T>(scope, key, requestHash);
      if (again) return again;
      throw e;
    }
  }

  private async replay<T>(scope: string, key: string, requestHash: string): Promise<IdempotentResult<T> | null> {
    const rec = await this.prisma.idempotencyRecord.findUnique({ where: { scope_key: { scope, key } } });
    if (!rec) return null;
    if (rec.requestHash !== requestHash) {
      throw Errors.unprocessable('IDEMPOTENCY_KEY_REUSED', 'Idempotency-Key đã được dùng cho một yêu cầu khác');
    }
    return { status: rec.responseStatus, body: rec.responseBody as T, replayed: true };
  }
}
