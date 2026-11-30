import { Injectable } from '@nestjs/common';
import { Prisma, QrTransfer } from '@prisma/client';
import { randomBytes } from 'crypto';
import { BANKS, generateQR } from 'vietqr';
import type { UserActor } from '../../common/actor';
import { Clock } from '../../common/clock';
import { Errors } from '../../common/errors';
import { isUniqueViolation } from '../../common/prisma-errors';
import { IdempotencyService } from '../../common/util/idempotency';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LedgerService } from '../wallet/ledger.service';
import { BankQrSettingsDto, ConfirmQrTransferDto, ListQrTransfersDto } from './qr.dto';

@Injectable()
export class QrService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly idem: IdempotencyService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  banks() {
    return BANKS.map(({ bin, shortName, name }) => ({ bin, shortName, name }));
  }

  async settings() {
    return (
      (await this.prisma.bankQrSettings.findUnique({ where: { id: 'default' } })) ?? {
        enabled: false,
        bankBin: '',
        bankName: '',
        accountNumber: '',
        accountName: '',
        version: 0,
      }
    );
  }

  async saveSettings(actorId: string, dto: BankQrSettingsDto) {
    const bank = BANKS.find((b) => b.bin === dto.bankBin);
    if (!bank) throw Errors.unprocessable('QR_BANK_INVALID', 'Ngân hàng không có trong danh sách hỗ trợ');
    return this.prisma.$transaction(async (tx) => {
      // Singleton may not exist yet: serialize initial creation as well as updates.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(80321, 1)::text`;
      const old = await tx.bankQrSettings.findUnique({ where: { id: 'default' } });
      if ((old?.version ?? 0) !== dto.version)
        throw Errors.conflict('QR_SETTINGS_STALE', 'Cấu hình đã thay đổi, hãy tải lại trang');
      const data = {
        enabled: dto.enabled,
        bankBin: dto.bankBin,
        bankName: bank.shortName,
        accountNumber: dto.accountNumber,
        accountName: dto.accountName,
        version: dto.version + 1,
        updatedBy: actorId,
      };
      const saved = await tx.bankQrSettings.upsert({ where: { id: 'default' }, create: data, update: data });
      await this.audit.log(
        {
          actorId,
          action: 'QR_SETTINGS_CHANGED',
          entityType: 'bank_qr_settings',
          entityId: 'default',
          before: { enabled: old?.enabled ?? false, version: old?.version ?? 0 },
          after: {
            enabled: saved.enabled,
            version: saved.version,
            bankBin: saved.bankBin,
            accountSuffix: saved.accountNumber.slice(-4),
          },
        },
        tx,
      );
      return saved;
    });
  }

  async createTopUp(actorId: string, customerId: string, amountVnd: number, key: string | undefined) {
    return this.topUpIntent(actorId, customerId, amountVnd, key, 'qr.topup');
  }

  private async ownCustomer(actor: UserActor) {
    if (actor.role !== 'CUSTOMER') throw Errors.forbidden('Chỉ tài khoản khách được tự nạp ví');
    const customer = await this.prisma.customer.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });
    if (!customer) throw Errors.notFound('Tài khoản chưa có hồ sơ khách hàng, vui lòng liên hệ quầy');
    return customer;
  }

  async createOwnTopUp(actor: UserActor, amountVnd: number, key: string | undefined) {
    const customer = await this.ownCustomer(actor);
    return this.topUpIntent(actor.id, customer.id, amountVnd, key, `qr.self-topup:${actor.id}`, true);
  }

  async ownTopUps(actor: UserActor, query: ListQrTransfersDto) {
    const customer = await this.ownCustomer(actor);
    return this.list(query, { customerId: customer.id, kind: 'TOP_UP' });
  }

  async ownTopUp(actor: UserActor, id: string) {
    const customer = await this.ownCustomer(actor);
    return this.get(id, customer.id);
  }

  private async topUpIntent(
    actorId: string,
    customerId: string,
    amountVnd: number,
    key: string | undefined,
    scope: string,
    reusePending = false,
  ) {
    const r = await this.idem.withIdempotency(scope, key, { customerId, amountVnd }, async (tx) => {
      if (reusePending) {
        // Serialize different browser tabs/keys for the same member's pending request.
        await tx.$queryRaw`SELECT id FROM customers WHERE id = ${customerId}::uuid FOR UPDATE`;
      }
      const wallet = await tx.walletAccount.findUnique({ where: { customerId } });
      if (!wallet) throw Errors.notFound('Không tìm thấy khách hàng');
      if (reusePending) {
        const existing = await tx.qrTransfer.findFirst({
          where: {
            customerId,
            kind: 'TOP_UP',
            amountVnd: BigInt(amountVnd),
            status: 'PENDING',
            createdBy: actorId,
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        });
        if (existing) return { status: 201, body: { id: existing.id } };
      }
      const transfer = await this.create(tx, actorId, {
        kind: 'TOP_UP',
        customerId,
        amountVnd: BigInt(amountVnd),
      });
      return { status: 201, body: { id: transfer.id } };
    });
    return { body: await this.get(r.body.id), replayed: r.replayed };
  }

  async createForPayment(actorId: string, paymentId: string, key: string | undefined) {
    const r = await this.idem.withIdempotency('qr.session', key, { paymentId }, async (tx) => {
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
      const p = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!p) throw Errors.notFound('Không tìm thấy khoản thanh toán');
      if (p.status !== 'PENDING')
        throw Errors.conflict('PAYMENT_NOT_PENDING', 'Khoản này đã được thanh toán');
      const existing = await tx.qrTransfer.findFirst({ where: { paymentId, status: 'PENDING' } });
      if (existing) return { status: 201, body: { id: existing.id } };
      const transfer = await this.create(tx, actorId, {
        kind: 'SESSION',
        paymentId,
        customerId: p.customerId,
        amountVnd: p.amountVnd,
      });
      return { status: 201, body: { id: transfer.id } };
    });
    return { body: await this.get(r.body.id), replayed: r.replayed };
  }

  private async create(
    tx: Prisma.TransactionClient,
    actorId: string,
    data: { kind: string; customerId: string | null; amountVnd: bigint; paymentId?: string },
  ) {
    const config = await tx.bankQrSettings.findUnique({ where: { id: 'default' } });
    if (!config?.enabled)
      throw Errors.conflict(
        'QR_NOT_CONFIGURED',
        'Quầy chưa bật nhận chuyển khoản QR. Vui lòng liên hệ nhân viên.',
      );
    const transfer = await tx.qrTransfer.create({
      data: {
        ...data,
        reference: `CG${randomBytes(10).toString('hex').toUpperCase()}`,
        createdBy: actorId,
        bankBin: config.bankBin,
        bankName: config.bankName,
        accountNumber: config.accountNumber,
        accountName: config.accountName,
      },
    });
    await this.audit.log(
      {
        actorId,
        action: 'QR_TRANSFER_CREATED',
        entityType: 'qr_transfer',
        entityId: transfer.id,
        after: { kind: transfer.kind, amountVnd: Number(transfer.amountVnd), reference: transfer.reference },
        metadata: { customerId: transfer.customerId, paymentId: transfer.paymentId },
      },
      tx,
    );
    return transfer;
  }

  private async find(id: string) {
    const t = await this.prisma.qrTransfer.findUnique({
      where: { id },
      include: {
        customer: { select: { displayName: true } },
        payment: { select: { status: true, session: { select: { station: { select: { code: true } } } } } },
      },
    });
    if (!t) throw Errors.notFound('Không tìm thấy giao dịch QR');
    return t;
  }

  private dto(t: QrTransfer) {
    return {
      id: t.id,
      reference: t.reference,
      kind: t.kind,
      customerId: t.customerId,
      paymentId: t.paymentId,
      amountVnd: Number(t.amountVnd),
      status: t.status,
      bankBin: t.bankBin,
      bankName: t.bankName,
      accountNumber: t.accountNumber,
      accountName: t.accountName,
      bankReference: t.bankReference,
      createdAt: t.createdAt,
      confirmedAt: t.confirmedAt,
    };
  }

  async get(id: string, ownerCustomerId?: string) {
    const t = await this.find(id);
    if (ownerCustomerId && (t.customerId !== ownerCustomerId || t.kind !== 'TOP_UP'))
      throw Errors.notFound('Không tìm thấy yêu cầu nạp tiền');
    const canPay = t.status === 'PENDING' && (!t.payment || t.payment.status === 'PENDING');
    const qr = canPay
      ? await generateQR({
          acqId: t.bankBin,
          accountNo: t.accountNumber,
          accountName: t.accountName,
          amount: Number(t.amountVnd),
          addInfo: t.reference,
        })
      : null;
    if (qr && (qr.code !== '00' || !qr.data))
      throw Errors.conflict('QR_GENERATION_FAILED', 'Không tạo được mã QR với cấu hình hiện tại');
    return {
      ...this.dto(t),
      customerName: t.customer?.displayName ?? null,
      stationCode: t.payment?.session?.station.code ?? null,
      canPay,
      qrDataUrl: qr?.data?.qrDataURL ?? null,
      qrPayload: qr?.data?.qrCode ?? null,
    };
  }

  async list(q: ListQrTransfersDto, scope: Prisma.QrTransferWhereInput = {}) {
    const where = { ...scope, status: q.status };
    const [items, total] = await Promise.all([
      this.prisma.qrTransfer.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: q.limit,
        skip: (q.page - 1) * q.limit,
        include: {
          customer: { select: { displayName: true } },
          payment: { select: { status: true, session: { select: { station: { select: { code: true } } } } } },
        },
      }),
      this.prisma.qrTransfer.count({ where }),
    ]);
    return {
      items: items.map((t) => ({
        ...this.dto(t),
        customerName: t.customer?.displayName ?? null,
        stationCode: t.payment?.session?.station.code ?? null,
        canPay: t.status === 'PENDING' && (!t.payment || t.payment.status === 'PENDING'),
      })),
      total,
      page: q.page,
    };
  }

  async confirm(actorId: string, id: string, key: string | undefined, dto: ConfirmQrTransferDto) {
    try {
      await this.idem.withIdempotency('qr.confirm', key, { id, ...dto }, async (tx) => {
        // All paths lock payment before transfer so CASH and QR cannot both settle it.
        const initial = await tx.qrTransfer.findUnique({ where: { id } });
        if (!initial) throw Errors.notFound('Không tìm thấy giao dịch QR');
        if (initial.paymentId)
          await tx.$queryRaw`SELECT id FROM payments WHERE id = ${initial.paymentId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM qr_transfers WHERE id = ${id}::uuid FOR UPDATE`;
        const t = await tx.qrTransfer.findUniqueOrThrow({ where: { id } });
        if (t.status === 'CONFIRMED') {
          if (t.bankReference !== dto.bankReference)
            throw Errors.conflict(
              'QR_ALREADY_CONFIRMED',
              'Giao dịch đã được xác nhận bằng mã ngân hàng khác',
            );
          return { status: 200, body: { id } };
        }
        if (t.status !== 'PENDING') throw Errors.conflict('QR_NOT_PENDING', 'Giao dịch QR đã hủy');
        const now = this.clock.now();
        if (t.kind === 'TOP_UP') {
          const wallet = await tx.walletAccount.findUniqueOrThrow({ where: { customerId: t.customerId! } });
          const entry = await this.ledger.apply(tx, {
            walletId: wallet.id,
            type: 'TOP_UP',
            amountVnd: Number(t.amountVnd),
            referenceType: 'qr_transfer',
            referenceId: t.id,
            idempotencyKey: `qr-topup:${t.id}`,
            actorId,
            paymentMethod: 'BANK_QR',
          });
          await this.audit.log(
            {
              actorId,
              action: 'TOP_UP_CONFIRMED',
              entityType: 'wallet',
              entityId: wallet.id,
              before: { balanceVnd: Number(entry.balanceAfterVnd - t.amountVnd) },
              after: { balanceVnd: Number(entry.balanceAfterVnd) },
              metadata: {
                qrTransferId: t.id,
                customerId: t.customerId,
                amountVnd: Number(t.amountVnd),
                method: 'BANK_QR',
                transactionId: entry.id,
              },
            },
            tx,
          );
        } else {
          const p = await tx.payment.findUniqueOrThrow({ where: { id: t.paymentId! } });
          if (p.status !== 'PENDING')
            throw Errors.conflict('PAYMENT_NOT_PENDING', 'Hóa đơn đã được thanh toán bằng phương thức khác');
          await tx.payment.update({
            where: { id: p.id },
            data: { status: 'CONFIRMED', method: 'BANK_QR', confirmedBy: actorId, confirmedAt: now },
          });
          if (p.sessionId)
            await tx.gamingSession.update({
              where: { id: p.sessionId },
              data: { paymentStatus: 'CONFIRMED' },
            });
          await this.audit.log(
            {
              actorId,
              action: 'PAYMENT_CONFIRMED',
              entityType: 'payment',
              entityId: p.id,
              before: { status: 'PENDING' },
              after: { status: 'CONFIRMED', method: 'BANK_QR' },
              metadata: { qrTransferId: t.id, amountVnd: Number(t.amountVnd), sessionId: p.sessionId },
            },
            tx,
          );
        }
        await tx.qrTransfer.update({
          where: { id },
          data: {
            status: 'CONFIRMED',
            bankReference: dto.bankReference,
            confirmedBy: actorId,
            confirmedAt: now,
          },
        });
        return { status: 200, body: { id } };
      });
    } catch (e) {
      if (isUniqueViolation(e))
        throw Errors.conflict('BANK_REFERENCE_USED', 'Mã giao dịch ngân hàng đã được dùng cho khoản khác');
      throw e;
    }
    return this.get(id);
  }

  async cancel(actorId: string, id: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM qr_transfers WHERE id = ${id}::uuid FOR UPDATE`;
      const t = await tx.qrTransfer.findUnique({ where: { id } });
      if (!t) throw Errors.notFound();
      if (t.status === 'CANCELLED') return;
      if (t.status !== 'PENDING')
        throw Errors.conflict('QR_NOT_PENDING', 'Không thể hủy giao dịch đã xác nhận');
      await tx.qrTransfer.update({ where: { id }, data: { status: 'CANCELLED' } });
      await this.audit.log(
        {
          actorId,
          action: 'QR_TRANSFER_CANCELLED',
          entityType: 'qr_transfer',
          entityId: id,
          before: { status: 'PENDING' },
          after: { status: 'CANCELLED' },
        },
        tx,
      );
    });
    return this.get(id);
  }
}
