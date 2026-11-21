import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { Errors } from '../../common/errors';
import { UuidParam } from '../../common/pipes';
import { isUniqueViolation } from '../../common/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateZoneDto, UpdateZoneDto } from './zones.dto';

@Controller('zones')
export class ZonesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequirePermissions('zones.read')
  list() {
    return this.prisma.zone.findMany({ orderBy: { code: 'asc' }, select: { id: true, code: true, name: true } });
  }

  @Post()
  @RequirePermissions('zones.manage')
  async create(@CurrentActor() actor: UserActor, @Body() dto: CreateZoneDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const z = await tx.zone.create({ data: dto, select: { id: true, code: true, name: true } });
        await this.audit.log({ actorId: actor.id, action: 'ZONE_CHANGED', entityType: 'zone', entityId: z.id, after: z }, tx);
        return z;
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw Errors.conflict('CONFLICT', 'Mã khu đã tồn tại');
      throw e;
    }
  }

  @Patch(':id')
  @RequirePermissions('zones.manage')
  async update(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string, @Body() dto: UpdateZoneDto) {
    const before = await this.prisma.zone.findUnique({ where: { id }, select: { id: true, code: true, name: true } });
    if (!before) throw Errors.notFound('Không tìm thấy khu');
    return this.prisma.$transaction(async (tx) => {
      const z = await tx.zone.update({ where: { id }, data: { name: dto.name }, select: { id: true, code: true, name: true } });
      await this.audit.log({ actorId: actor.id, action: 'ZONE_CHANGED', entityType: 'zone', entityId: id, before, after: z }, tx);
      return z;
    });
  }
}
