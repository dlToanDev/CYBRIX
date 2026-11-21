import { Injectable } from '@nestjs/common';
import { GamingSession, Payment, Prisma } from '@prisma/client';
import { Clock } from '../../common/clock';
import { Errors } from '../../common/errors';
import { isUniqueViolation } from '../../common/prisma-errors';
import { FaultInjector } from '../../common/testing/fault-injector';
import { requireIdempotencyKey } from '../../common/util/idempotency';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { calculateFee, computeActiveSeconds } from '../billing/billing';
import { EventsService } from '../events/events.service';
import { PaymentDto } from '../payments/payments.mapper';
import { StreamService } from '../stream/stream.service';
import { InsufficientFundsError, LedgerService } from '../wallet/ledger.service';
import { EndSessionDto } from './sessions.dto';

export interface Settlement {
  sessionId: string;
  activeSeconds: number;
  priceSnapshotVnd: number;
  totalAmountVnd: number;
  paymentStatus: 'CONFIRMED' | 'PENDING';
  payment: Pick<PaymentDto, 'id' | 'method' | 'status' | 'amountVnd'> | null;
  amountDueVnd?: number;
  walletBalanceVnd?: number;
}

const OPEN = ['ACTIVE', 'PAUSED'];

@Injectable()
export class SettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
    private readonly events: EventsService,
    private readonly stream: StreamService,
    private readonly clock: Clock,
    private readonly faults: FaultInjector,
  ) {}

  /** Xem trước số tiền (không ghi DB) — cùng công thức với end(). */
  async preview(id: string) {
    const s = await this.prisma.gamingSession.findUnique({ where: { id }, include: { customer: { include: { wallet: true } } } });
    if (!s) throw Errors.notFound('Không tìm thấy phiên chơi');
    if (!OPEN.includes(s.status)) throw Errors.conflict('SESSION_NOT_OPEN', 'Phiên không còn mở');
    const activeSeconds = computeActiveSeconds(s.startedAt, this.clock.now(), s.totalPausedSeconds, s.pausedAt);
    const wallet = s.customer?.wallet;
    return {
      sessionId: s.id,
      activeSeconds,
      priceSnapshotVnd: s.priceSnapshotVnd,
      estimatedAmountVnd: calculateFee(activeSeconds, s.priceSnapshotVnd),
      ...(wallet ? { walletBalanceVnd: Number(wallet.balanceVnd) } : {}),
    };
  }

  /**
   * UC-B08: kết thúc phiên + thanh toán trong MỘT transaction.
   * Khóa dòng phiên (FOR UPDATE): request thứ hai chờ, thấy ENDED và nhận lại settlement đã lưu → không trừ tiền 2 lần.
   */
  async end(actorId: string, id: string, rawKey: string | undefined, dto: EndSessionDto): Promise<{ body: Settlement; replayed: boolean }> {
    const key = requireIdempotencyKey(rawKey);
    let result: { body: Settlement; replayed: boolean; stationId: string };
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM gaming_sessions WHERE id = ${id}::uuid FOR UPDATE`;
        if (!locked.length) throw Errors.notFound('Không tìm thấy phiên chơi');
        const s = await tx.gamingSession.findUniqueOrThrow({ where: { id } });
        if (s.status === 'ENDED') return { body: await this.storedSettlement(tx, s), replayed: true, stationId: s.stationId };
        if (!OPEN.includes(s.status)) throw Errors.conflict('SESSION_NOT_OPEN', 'Phiên không còn mở');
        if (dto.paymentMethod === 'WALLET' && !s.customerId) {
          throw Errors.unprocessable('WALLET_REQUIRES_CUSTOMER', 'Khách vãng lai không thể thanh toán bằng ví');
        }
        if (dto.paymentMethod === 'CASH' && dto.cashReceivedConfirmed !== true) {
          throw Errors.unprocessable('CASH_NOT_CONFIRMED', 'Cần xác nhận đã nhận đủ tiền mặt', [{ field: 'cashReceivedConfirmed', constraints: ['equals'] }]);
        }

        const endedAt = this.clock.now();
        const activeSeconds = computeActiveSeconds(s.startedAt, endedAt, s.totalPausedSeconds, s.pausedAt);
        const fee = calculateFee(activeSeconds, s.priceSnapshotVnd);
        const totalPaused = s.pausedAt ? s.totalPausedSeconds + Math.max(0, Math.floor((endedAt.getTime() - s.pausedAt.getTime()) / 1000)) : s.totalPausedSeconds;

        let payment: Payment | null = null;
        let walletBalanceVnd: number | undefined;
        if (fee > 0) {
          let method = dto.paymentMethod;
          let confirmed = method === 'CASH';
          if (method === 'WALLET') {
            const wallet = await tx.walletAccount.findUniqueOrThrow({ where: { customerId: s.customerId! } });
            try {
              const t = await this.ledger.apply(tx, {
                walletId: wallet.id,
                type: 'SESSION_CHARGE',
                amountVnd: -fee,
                referenceType: 'gaming_session',
                referenceId: s.id,
                idempotencyKey: `session-end:${s.id}`,
                actorId,
                paymentMethod: 'WALLET',
              });
              confirmed = true;
              walletBalanceVnd = Number(t.balanceAfterVnd);
            } catch (e) {
              if (!(e instanceof InsufficientFundsError)) throw e;
              method = 'DEFERRED'; // không đủ tiền → ghi nợ, KHÔNG trừ một phần
              walletBalanceVnd = Number(wallet.balanceVnd);
            }
          }
          payment = await tx.payment.create({
            data: {
              sessionId: s.id,
              customerId: s.customerId,
              method,
              amountVnd: BigInt(fee),
              status: confirmed ? 'CONFIRMED' : 'PENDING',
              confirmedBy: confirmed ? actorId : null,
              confirmedAt: confirmed ? endedAt : null,
            },
          });
        }
        this.faults.at('session.end.afterLedger');

        const paymentStatus = payment === null || payment.status === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING';
        await tx.gamingSession.update({
          where: { id },
          data: {
            status: 'ENDED',
            endedAt,
            pausedAt: null,
            totalPausedSeconds: totalPaused,
            activeSeconds,
            totalAmountVnd: BigInt(fee),
            paymentStatus,
            closedBy: actorId,
            endIdempotencyKey: key,
          },
        });
        await this.audit.log(
          {
            actorId,
            action: 'SESSION_ENDED',
            entityType: 'gaming_session',
            entityId: id,
            before: { status: s.status },
            after: { status: 'ENDED', activeSeconds, totalAmountVnd: fee, paymentStatus, paymentMethod: payment?.method ?? null },
          },
          tx,
        );
        if (payment?.status === 'CONFIRMED') {
          await this.events.record(
            { eventType: 'PAYMENT_CONFIRMED', actorId, entityType: 'payment', entityId: payment.id, metadata: { sessionId: id, method: payment.method, amountVnd: fee } },
            tx,
          );
        }
        if (walletBalanceVnd === undefined && s.customerId) {
          const w = await tx.walletAccount.findUnique({ where: { customerId: s.customerId } });
          if (w) walletBalanceVnd = Number(w.balanceVnd);
        }
        const body: Settlement = {
          sessionId: id,
          activeSeconds,
          priceSnapshotVnd: s.priceSnapshotVnd,
          totalAmountVnd: fee,
          paymentStatus,
          payment: payment && { id: payment.id, method: payment.method, status: payment.status, amountVnd: fee },
          ...(paymentStatus === 'PENDING' ? { amountDueVnd: fee } : {}),
          ...(walletBalanceVnd !== undefined ? { walletBalanceVnd } : {}),
        };
        return { body, replayed: false, stationId: s.stationId };
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw Errors.unprocessable('IDEMPOTENCY_KEY_REUSED', 'Idempotency-Key đã được dùng cho một yêu cầu khác');
      throw e;
    }
    if (!result.replayed) this.stream.publish('station.updated', { stationId: result.stationId, sessionId: id });
    return { body: result.body, replayed: result.replayed };
  }

  private async storedSettlement(tx: Prisma.TransactionClient, s: GamingSession): Promise<Settlement> {
    const payment = await tx.payment.findFirst({ where: { sessionId: s.id }, orderBy: { createdAt: 'asc' } });
    const wallet = s.customerId ? await tx.walletAccount.findUnique({ where: { customerId: s.customerId } }) : null;
    const total = Number(s.totalAmountVnd ?? 0);
    const paymentStatus = s.paymentStatus === 'PENDING' ? 'PENDING' : 'CONFIRMED';
    return {
      sessionId: s.id,
      activeSeconds: s.activeSeconds ?? 0,
      priceSnapshotVnd: s.priceSnapshotVnd,
      totalAmountVnd: total,
      paymentStatus,
      payment: payment && { id: payment.id, method: payment.method, status: payment.status, amountVnd: Number(payment.amountVnd) },
      ...(paymentStatus === 'PENDING' ? { amountDueVnd: total } : {}),
      ...(wallet ? { walletBalanceVnd: Number(wallet.balanceVnd) } : {}),
    };
  }
}
