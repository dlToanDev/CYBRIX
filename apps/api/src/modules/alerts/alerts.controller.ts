import { Controller, Get, Param, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, Matches, Max, Min } from 'class-validator';
import { Prisma } from '@prisma/client';
import type { Actor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions, RequireScopes } from '../../common/decorators/require.decorator';
import { Errors } from '../../common/errors';
import { UuidParam } from '../../common/pipes';
import { PrismaService } from '../../prisma/prisma.service';
class ListAlertsDto {
  @IsOptional() @IsIn(['OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE']) status?:
    'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'FALSE_POSITIVE';
  @IsOptional() @IsISO8601({ strict: true }) @Matches(/(Z|[+-]\d{2}:\d{2})$/) since?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}
@Controller('security-alerts')
@RequirePermissions('alerts.operational.manage')
@RequireScopes('alerts:read')
export class AlertsController {
  constructor(private readonly prisma: PrismaService) {}
  private canSeeSecurity(actor: Actor) {
    return actor.kind === 'service' || actor.permissions.has('alerts.security.manage');
  }
  @Get() async list(@CurrentActor() actor: Actor, @Query() q: ListAlertsDto) {
    const where: Prisma.SecurityAlertWhereInput = {
      status: q.status,
      createdAt: q.since ? { gte: new Date(q.since) } : undefined,
      ...(this.canSeeSecurity(actor) ? {} : { category: 'OPERATIONAL' }),
    };
    const page = q.page ?? 1,
      limit = q.limit ?? 20;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.securityAlert.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: (page - 1) * limit,
      }),
      this.prisma.securityAlert.count({ where }),
    ]);
    return { items, total, page };
  }
  @Get(':id') async get(@CurrentActor() actor: Actor, @Param('id', UuidParam) id: string) {
    const alert = await this.prisma.securityAlert.findUnique({ where: { id }, include: { history: true } });
    if (!alert || (!this.canSeeSecurity(actor) && alert.category === 'SECURITY')) throw Errors.notFound();
    return alert;
  }
}
