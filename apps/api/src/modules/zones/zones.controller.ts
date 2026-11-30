import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { Errors } from '../../common/errors';
import { UuidParam } from '../../common/pipes';
import { isUniqueViolation } from '../../common/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateZoneDto, SaveFloorLayoutDto, UpdateZoneDto } from './zones.dto';
import { validateFloorLayout } from './floor-layout';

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

  @Put(':id/layout')
  @RequirePermissions('zones.manage', 'stations.manage')
  async saveLayout(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string, @Body() dto: SaveFloorLayoutDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM zones WHERE id = ${id}::uuid FOR UPDATE`;
      const zone = await tx.zone.findUnique({ where: { id } });
      if (!zone) throw Errors.notFound('Không tìm thấy khu');
      if (zone.layoutVersion !== dto.version)
        throw Errors.conflict('LAYOUT_CHANGED', 'Sơ đồ đã được cập nhật ở nơi khác. Hãy tải lại trước khi lưu');
      const stations = await tx.station.findMany({ where: { zoneId: id }, select: { id: true } });
      validateFloorLayout(dto, stations.map((s) => s.id));
      const floorLayout = { columns: dto.columns, rows: dto.rows, placements: dto.placements.map((p) => ({ stationId: p.stationId, row: p.row, column: p.column })) };
      const updated = await tx.zone.update({ where: { id }, data: { floorLayout, layoutVersion: { increment: 1 } } });
      await this.audit.log({ actorId: actor.id, action: 'ZONE_CHANGED', entityType: 'zone', entityId: id,
        before: { floorLayout: zone.floorLayout }, after: { floorLayout } }, tx);
      return { floorLayout: updated.floorLayout, layoutVersion: updated.layoutVersion };
    });
  }
}
