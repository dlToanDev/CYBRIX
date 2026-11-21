import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { UserActor } from '../../common/actor';
import { Errors } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { toTransactionDto } from './ledger.service';
import { ListTransactionsDto } from './transactions.dto';

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: Omit<ListTransactionsDto, 'page' | 'limit'> & { page: number; limit: number }) {
    const where: Prisma.WalletTransactionWhereInput = {
      type: q.type,
      wallet: q.customerId ? { customerId: q.customerId } : undefined,
      createdAt: q.from || q.to ? { gte: q.from, lt: q.to } : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.walletTransaction.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.walletTransaction.count({ where }),
    ]);
    return { items: rows.map(toTransactionDto), total, page: q.page };
  }

  /**
   * Object-level authorization: có transactions.read.any → xem mọi giao dịch;
   * ngược lại chỉ giao dịch thuộc ví của chính mình. Không thuộc quyền → 404 (không tiết lộ tồn tại).
   */
  async getFor(actor: UserActor, id: string) {
    const t = await this.prisma.walletTransaction.findUnique({ where: { id }, include: { wallet: { include: { customer: true } } } });
    const own = t?.wallet.customer.userId === actor.id;
    if (!t || (!actor.permissions.has('transactions.read.any') && !own)) throw Errors.notFound();
    return toTransactionDto(t);
  }
}
