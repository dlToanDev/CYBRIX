import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Clock } from '../../common/clock';
import { Errors } from '../../common/errors';
import { isUniqueViolation } from '../../common/prisma-errors';
import { IdempotencyService, IdempotentResult } from '../../common/util/idempotency';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PricingService } from '../pricing/pricing.service';
import { StreamService } from '../stream/stream.service';
import { ListSessionsDto, StartSessionDto } from './sessions.dto';
import { SESSION_INCLUDE, SessionDto, toSessionDto } from './sessions.mapper';

const busy = () => Errors.conflict('STATION_BUSY', 'Máy đang có phiên chơi');

@Injectable()
export class SessionsService {
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly pricing: PricingService,
    protected readonly audit: AuditService,
    protected readonly stream: StreamService,
    protected readonly idem: IdempotencyService,
    protected readonly clock: Clock,
  ) {}

  /** UC-B07: mở phiên. Khóa dòng station (FOR UPDATE) + partial unique index chặn 2 phiên mở trên 1 máy. */
  async start(actorId: string, dto: StartSessionDto, key?: string): Promise<IdempotentResult<SessionDto>> {
    const run = async (tx: Prisma.TransactionClient) => {
      const locked = await tx.$queryRaw<{ id: string; zone_id: string; maintenance_status: string }[]>`
        SELECT id, zone_id, maintenance_status FROM stations WHERE id = ${dto.stationId}::uuid FOR UPDATE`;
      const st = locked[0];
      if (!st) throw Errors.notFound('Không tìm thấy máy');
      if (st.maintenance_status === 'MAINTENANCE') throw Errors.conflict('STATION_IN_MAINTENANCE', 'Máy đang bảo trì');
      if (dto.customerId && !(await tx.customer.findUnique({ where: { id: dto.customerId } }))) {
        throw Errors.notFound('Không tìm thấy khách hàng');
      }
      if (await tx.gamingSession.count({ where: { stationId: dto.stationId, status: { in: ['ACTIVE', 'PAUSED'] } } })) throw busy();
      const now = this.clock.now();
      const rate = await this.pricing.getEffectiveRate(st.zone_id, now, tx);
      const s = await tx.gamingSession.create({
        data: {
          stationId: dto.stationId,
          customerId: dto.customerId,
          status: 'ACTIVE',
          startedAt: now,
          priceSnapshotVnd: rate.pricePerHourVnd,
          pricingRuleId: rate.ruleId,
          openedBy: actorId,
        },
        include: SESSION_INCLUDE,
      });
      await this.audit.log(
        {
          actorId,
          action: 'SESSION_STARTED',
          entityType: 'gaming_session',
          entityId: s.id,
          after: { stationId: s.stationId, customerId: s.customerId, priceSnapshotVnd: s.priceSnapshotVnd },
          metadata: { stationCode: s.station.code },
        },
        tx,
      );
      return { status: 201, body: toSessionDto(s) };
    };

    let result: IdempotentResult<SessionDto>;
    try {
      result = key
        ? await this.idem.withIdempotency('session.start', key, dto, run)
        : { ...(await this.prisma.$transaction(run)), replayed: false };
    } catch (e) {
      if (isUniqueViolation(e)) throw busy();
      throw e;
    }
    if (!result.replayed) this.stream.publish('station.updated', { stationId: dto.stationId, sessionId: result.body.id });
    return result;
  }

  async list(q: ListSessionsDto) {
    const where: Prisma.GamingSessionWhereInput = {
      status: q.status,
      stationId: q.stationId,
      customerId: q.customerId,
      startedAt: q.from || q.to ? { gte: q.from, lt: q.to } : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.gamingSession.findMany({ where, include: SESSION_INCLUDE, orderBy: [{ startedAt: 'desc' }, { id: 'asc' }], skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.gamingSession.count({ where }),
    ]);
    return { items: rows.map(toSessionDto), total, page: q.page };
  }

  async get(id: string): Promise<SessionDto> {
    const s = await this.prisma.gamingSession.findUnique({ where: { id }, include: SESSION_INCLUDE });
    if (!s) throw Errors.notFound('Không tìm thấy phiên chơi');
    return toSessionDto(s);
  }
}
