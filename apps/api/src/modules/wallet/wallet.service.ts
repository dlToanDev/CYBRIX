import { Injectable } from '@nestjs/common';
import { IdempotencyService } from '../../common/util/idempotency';
import { Errors } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LedgerService, toTransactionDto, TransactionDto } from './ledger.service';
import { TopUpDto } from './wallet.dto';

export interface TopUpResult {
  transaction: TransactionDto;
  balanceVnd: number;
}

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly idem: IdempotencyService,
    private readonly audit: AuditService,
  ) {}

  /** UC-C03: nạp tiền idempotent. */
  async topUp(actorId: string, customerId: string, key: string | undefined, dto: TopUpDto) {
    const wallet = await this.prisma.walletAccount.findUnique({ where: { customerId } });
    if (!wallet) throw Errors.notFound('Không tìm thấy khách hàng');
    return this.idem.withIdempotency<TopUpResult>('wallet.topup', key, { customerId, ...dto }, async (tx) => {
      const t = await this.ledger.apply(tx, {
        walletId: wallet.id,
        type: 'TOP_UP',
        amountVnd: dto.amountVnd,
        referenceType: 'top_up',
        referenceId: customerId,
        idempotencyKey: `topup:${key}`,
        actorId,
        paymentMethod: dto.method,
      });
      await this.audit.log(
        {
          actorId,
          action: 'TOP_UP_CONFIRMED',
          entityType: 'wallet',
          entityId: wallet.id,
          before: { balanceVnd: Number(t.balanceAfterVnd) - dto.amountVnd },
          after: { balanceVnd: Number(t.balanceAfterVnd) },
          metadata: { customerId, amountVnd: dto.amountVnd, method: dto.method, transactionId: t.id },
        },
        tx,
      );
      return { status: 201, body: { transaction: toTransactionDto(t), balanceVnd: Number(t.balanceAfterVnd) } };
    });
  }
}
