import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, Max, Min } from 'class-validator';
import { Prisma, Severity } from '@prisma/client';
import type { Actor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions, RequireScopes } from '../../common/decorators/require.decorator';
import { Errors } from '../../common/errors';
import { UuidParam } from '../../common/pipes';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StreamService } from '../stream/stream.service';

class ListAlertsDto {
  @IsOptional()
  @IsIn(['OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE'])
  status?: 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'FALSE_POSITIVE';

  @IsOptional()
  @IsIn(['SECURITY', 'OPERATIONAL'])
  category?: 'SECURITY' | 'OPERATIONAL';

  @IsOptional()
  @IsIn(['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
  severity?: Severity;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  since?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

class UpdateAlertDto {
  @IsIn(['OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE'])
  status!: 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'FALSE_POSITIVE';

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  assignedTo?: string;
}

@Controller('security-alerts')
@RequirePermissions('alerts.operational.manage')
@RequireScopes('alerts:read')
export class AlertsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly stream: StreamService,
  ) {}

  private canSeeSecurity(actor: Actor) {
    return actor.kind === 'service' || actor.permissions.has('alerts.security.manage');
  }

  private canManageSecurity(actor: Actor) {
    return actor.kind === 'service' || actor.permissions.has('alerts.security.manage');
  }

  @Get()
  async list(@CurrentActor() actor: Actor, @Query() q: ListAlertsDto) {
    const fromDate = q.from ? new Date(q.from) : q.since ? new Date(q.since) : undefined;
    const toDate = q.to ? new Date(q.to) : undefined;

    const where: Prisma.SecurityAlertWhereInput = {
      status: q.status,
      severity: q.severity,
      type: q.type,
      createdAt:
        fromDate || toDate
          ? {
              gte: fromDate,
              lte: toDate,
            }
          : undefined,
      ...(this.canSeeSecurity(actor)
        ? q.category
          ? { category: q.category }
          : {}
        : { category: 'OPERATIONAL' }),
    };

    const page = q.page ?? 1;
    const limit = q.limit ?? 20;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.securityAlert.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: (page - 1) * limit,
        include: { history: { orderBy: { at: 'asc' } } },
      }),
      this.prisma.securityAlert.count({ where }),
    ]);

    return { items, total, page };
  }

  @Get(':id')
  async get(@CurrentActor() actor: Actor, @Param('id', UuidParam) id: string) {
    const alert = await this.prisma.securityAlert.findUnique({
      where: { id },
      include: { history: { orderBy: { at: 'asc' } } },
    });

    if (!alert || (!this.canSeeSecurity(actor) && alert.category === 'SECURITY')) {
      throw Errors.notFound();
    }

    return alert;
  }

  @Patch(':id')
  async update(
    @CurrentActor() actor: Actor,
    @Param('id', UuidParam) id: string,
    @Body() dto: UpdateAlertDto,
  ) {
    const alert = await this.prisma.securityAlert.findUnique({ where: { id } });
    if (!alert) {
      throw Errors.notFound();
    }

    if (alert.category === 'SECURITY' && !this.canManageSecurity(actor)) {
      throw Errors.forbidden('Thiếu quyền alerts.security.manage');
    }

    const allowedTransitions: Record<string, string[]> = {
      OPEN: ['INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE'],
      INVESTIGATING: ['OPEN', 'RESOLVED', 'FALSE_POSITIVE'],
      RESOLVED: [],
      FALSE_POSITIVE: [],
    };

    const allowed = allowedTransitions[alert.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw Errors.conflict(
        'INVALID_TRANSITION',
        `Không thể chuyển đổi từ trạng thái ${alert.status} sang ${dto.status}`,
      );
    }

    if (['RESOLVED', 'FALSE_POSITIVE'].includes(dto.status)) {
      if (!dto.note || dto.note.trim().length < 10) {
        throw Errors.unprocessable('VALIDATION_FAILED', 'Ghi chú xử lý phải có ít nhất 10 ký tự');
      }
    }

    const now = new Date();
    const actorId = actor.id || 'system';

    const updated = await this.prisma.$transaction(async (tx) => {
      const isResolving = ['RESOLVED', 'FALSE_POSITIVE'].includes(dto.status);
      const res = await tx.securityAlert.update({
        where: { id },
        data: {
          status: dto.status,
          assignedTo: dto.assignedTo !== undefined ? dto.assignedTo : alert.assignedTo,
          resolutionNote: isResolving ? dto.note?.trim() : undefined,
          resolvedBy: isResolving ? actorId : undefined,
          resolvedAt: isResolving ? now : undefined,
        },
        include: { history: { orderBy: { at: 'asc' } } },
      });

      await tx.alertStatusHistory.create({
        data: {
          alertId: alert.id,
          fromStatus: alert.status,
          toStatus: dto.status,
          actorId,
          note: dto.note?.trim() ?? null,
          at: now,
        },
      });

      await this.audit.log(
        {
          action: 'ALERT_STATUS_CHANGED',
          actorId,
          entityType: 'security_alert',
          entityId: alert.id,
          before: { status: alert.status },
          after: { status: dto.status, note: dto.note },
        },
        tx,
      );

      return res;
    });

    this.stream.publish('alert.updated', { id: alert.id, status: dto.status });
    return updated;
  }
}
