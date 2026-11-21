import { Controller, Get, Query } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { PageQueryDto } from '../users/users.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { SESSION_INCLUDE, toSessionDto } from '../sessions/sessions.mapper';
import { toTransactionDto } from '../wallet/ledger.service';

/** Dữ liệu của chính người đang đăng nhập — phạm vi luôn lấy từ session server, không nhận id từ client. */
@Controller('me')
@RequirePermissions('self.read')
export class MeController {
  constructor(private readonly prisma: PrismaService) {}

  private customerOf(actor: UserActor) {
    return this.prisma.customer.findUnique({ where: { userId: actor.id }, include: { wallet: true } });
  }

  @Get()
  async me(@CurrentActor() actor: UserActor) {
    const c = await this.customerOf(actor);
    return {
      user: { id: actor.id, username: actor.username, role: actor.role },
      customer: c ? { id: c.id, displayName: c.displayName, phone: c.phone } : null,
      walletBalanceVnd: c?.wallet ? Number(c.wallet.balanceVnd) : null,
    };
  }

  @Get('transactions')
  async transactions(@CurrentActor() actor: UserActor, @Query() q: PageQueryDto) {
    const c = await this.customerOf(actor);
    if (!c?.wallet) return { items: [], total: 0, page: q.page };
    const where = { walletId: c.wallet.id };
    const [rows, total] = await Promise.all([
      this.prisma.walletTransaction.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.walletTransaction.count({ where }),
    ]);
    return { items: rows.map(toTransactionDto), total, page: q.page };
  }

  @Get('sessions')
  async sessions(@CurrentActor() actor: UserActor, @Query() q: PageQueryDto) {
    const c = await this.customerOf(actor);
    if (!c) return { items: [], total: 0, page: q.page };
    const where = { customerId: c.id };
    const [rows, total] = await Promise.all([
      this.prisma.gamingSession.findMany({ where, include: SESSION_INCLUDE, orderBy: [{ startedAt: 'desc' }, { id: 'asc' }], skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.gamingSession.count({ where }),
    ]);
    return { items: rows.map(toSessionDto), total, page: q.page };
  }
}
