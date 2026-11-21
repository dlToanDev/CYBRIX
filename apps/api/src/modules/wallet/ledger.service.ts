import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, WalletTransaction, WalletTransactionType } from '@prisma/client';
import { AppError, Errors } from '../../common/errors';

export class InsufficientFundsError extends AppError {
  constructor() {
    super('INSUFFICIENT_FUNDS', 'Số dư ví không đủ', HttpStatus.CONFLICT);
  }
}

export interface LedgerEntry {
  walletId: string;
  type: WalletTransactionType;
  /** Âm = trừ tiền. Số nguyên VND, khác 0. */
  amountVnd: number;
  referenceType: string;
  referenceId: string;
  idempotencyKey: string;
  actorId: string;
  paymentMethod?: string | null;
  requestHash?: string | null;
}

/**
 * ĐIỂM DUY NHẤT trong codebase được sửa wallet_accounts.balance_vnd.
 * Một câu UPDATE có điều kiện → không bao giờ âm kể cả khi nhiều request đồng thời.
 */
@Injectable()
export class LedgerService {
  async apply(tx: Prisma.TransactionClient, e: LedgerEntry): Promise<WalletTransaction> {
    if (!Number.isSafeInteger(e.amountVnd) || e.amountVnd === 0) throw new RangeError('amountVnd phải là số nguyên khác 0');
    const amount = BigInt(e.amountVnd);
    const rows = await tx.$queryRaw<{ balance_vnd: bigint }[]>`
      UPDATE wallet_accounts
         SET balance_vnd = balance_vnd + ${amount}, version = version + 1, updated_at = now()
       WHERE id = ${e.walletId}::uuid AND balance_vnd + ${amount} >= 0
   RETURNING balance_vnd`;
    if (rows.length === 0) {
      const exists = await tx.walletAccount.count({ where: { id: e.walletId } });
      if (!exists) throw Errors.notFound('Không tìm thấy ví');
      throw new InsufficientFundsError();
    }
    return tx.walletTransaction.create({
      data: {
        walletId: e.walletId,
        type: e.type,
        amountVnd: amount,
        balanceAfterVnd: rows[0].balance_vnd,
        referenceType: e.referenceType,
        referenceId: e.referenceId,
        idempotencyKey: e.idempotencyKey,
        actorId: e.actorId,
        paymentMethod: e.paymentMethod ?? null,
        requestHash: e.requestHash ?? null,
      },
    });
  }
}

export const toTransactionDto = (t: WalletTransaction) => ({
  id: t.id,
  walletId: t.walletId,
  type: t.type,
  amountVnd: Number(t.amountVnd),
  balanceAfterVnd: Number(t.balanceAfterVnd),
  referenceType: t.referenceType,
  referenceId: t.referenceId,
  paymentMethod: t.paymentMethod,
  createdAt: t.createdAt.toISOString(),
});
export type TransactionDto = ReturnType<typeof toTransactionDto>;
