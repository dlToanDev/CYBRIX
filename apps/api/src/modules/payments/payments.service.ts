import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { Errors } from '../../common/errors';
import { requireIdempotencyKey } from '../../common/util/idempotency';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ListPaymentsDto } from './payments.dto';
import { PaymentDto, toPaymentDto } from './payments.mapper';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(q: ListPaymentsDto) {
    const where = { status: q.status };
    const [rows, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: { session: { select: { station: { select: { code: true } } } }, customer: { select: { displayName: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return {
      items: rows.map((p) => ({ ...toPaymentDto(p), stationCode: p.session?.station.code ?? null, customerName: p.customer?.displayName ?? null })),
      total,
      page: q.page,
    };
  }

  async get(id: string): Promise<PaymentDto> {
    const p = await this.prisma.payment.findUnique({ where: { id } });
    if (!p) throw Errors.notFound('Không tìm thấy khoản thanh toán');
    return toPaymentDto(p);
  }

  /** UC-C05: xác nhận khoản PENDING đã thu tiền mặt. Đã CONFIRMED → trả lại kết quả cũ (replayed). */
  async confirm(actorId: string, id: string, rawKey: string | undefined): Promise<{ body: PaymentDto; replayed: boolean }> {
    requireIdempotencyKey(rawKey);
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM payments WHERE id = ${id}::uuid FOR UPDATE`;
      if (!locked.length) throw Errors.notFound('Không tìm thấy khoản thanh toán');
      const p = await tx.payment.findUniqueOrThrow({ where: { id } });
      if (p.status === 'CONFIRMED') return { body: toPaymentDto(p), replayed: true };
      if (p.status !== 'PENDING') throw Errors.conflict('PAYMENT_NOT_PENDING', 'Khoản thanh toán không ở trạng thái chờ');
      const updated = await tx.payment.update({
        where: { id },
        data: { status: 'CONFIRMED', method: 'CASH', confirmedBy: actorId, confirmedAt: this.clock.now() },
      });
      if (p.sessionId) await tx.gamingSession.update({ where: { id: p.sessionId }, data: { paymentStatus: 'CONFIRMED' } });
      await tx.qrTransfer.updateMany({ where: { paymentId: id, status: 'PENDING' }, data: { status: 'CANCELLED' } });
      await this.audit.log(
        {
          actorId,
          action: 'PAYMENT_CONFIRMED',
          entityType: 'payment',
          entityId: id,
          before: { status: p.status, method: p.method },
          after: { status: 'CONFIRMED', method: 'CASH' },
          metadata: { sessionId: p.sessionId, amountVnd: Number(p.amountVnd) },
        },
        tx,
      );
      return { body: toPaymentDto(updated), replayed: false };
    });
  }
}
