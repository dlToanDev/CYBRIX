import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Errors } from '../../common/errors';
import { isUniqueViolation } from '../../common/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { BulkCreateStationsDto, CreateStationDto, UpdateStationDto } from './stations.dto';

const INCLUDE = { zone: true, seat: true } satisfies Prisma.StationInclude;
type StationRow = Prisma.StationGetPayload<{ include: typeof INCLUDE }>;

export interface StationDto {
  id: string;
  code: string;
  name: string;
  zoneId: string;
  zone: { id: string; code: string; name: string };
  maintenanceStatus: 'NORMAL' | 'MAINTENANCE';
  maintenanceReason: string | null;
  position: number;
  seat: { id: string; code: string } | null;
}

export const toStationDto = (s: StationRow): StationDto => ({
  id: s.id,
  code: s.code,
  name: s.name,
  zoneId: s.zoneId,
  zone: { id: s.zone.id, code: s.zone.code, name: s.zone.name },
  maintenanceStatus: s.maintenanceStatus,
  maintenanceReason: s.maintenanceReason,
  position: s.position,
  seat: s.seat ? { id: s.seat.id, code: s.seat.code } : null,
});

const snapshot = (s: StationRow) => ({
  code: s.code,
  name: s.name,
  zoneId: s.zoneId,
  position: s.position,
  maintenanceStatus: s.maintenanceStatus,
  seatId: s.seat?.id ?? null,
});

@Injectable()
export class StationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(zoneId?: string): Promise<StationDto[]> {
    const rows = await this.prisma.station.findMany({ where: zoneId ? { zoneId } : {}, include: INCLUDE, orderBy: [{ position: 'asc' }, { code: 'asc' }] });
    return rows.map(toStationDto);
  }

  async get(id: string): Promise<StationDto> {
    return toStationDto(await this.findOrThrow(id));
  }

  async create(actorId: string, dto: CreateStationDto): Promise<StationDto> {
    await this.assertZone(dto.zoneId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM zones WHERE id = ${dto.zoneId}::uuid FOR UPDATE`;
        const s = await tx.station.create({ data: dto, include: INCLUDE });
        await this.audit.log({ actorId, action: 'STATION_CHANGED', entityType: 'station', entityId: s.id, after: snapshot(s) }, tx);
        return toStationDto(s);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw Errors.conflict('CONFLICT', 'Mã máy đã tồn tại');
      throw e;
    }
  }

  async update(actorId: string, id: string, dto: UpdateStationDto): Promise<StationDto> {
    const before = await this.findOrThrow(id);
    if (dto.zoneId) await this.assertZone(dto.zoneId);
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.station.update({ where: { id }, data: dto, include: INCLUDE });
      await this.audit.log({ actorId, action: 'STATION_CHANGED', entityType: 'station', entityId: id, before: snapshot(before), after: snapshot(s) }, tx);
      return toStationDto(s);
    });
  }

  /** Machines and their seats are created together; a code conflict rolls back the entire batch. */
  async createBulk(actorId: string, dto: BulkCreateStationsDto): Promise<StationDto[]> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM zones WHERE id = ${dto.zoneId}::uuid FOR UPDATE`;
        if (!(await tx.zone.findUnique({ where: { id: dto.zoneId } }))) throw Errors.notFound('Không tìm thấy khu');
        const last = await tx.station.aggregate({ where: { zoneId: dto.zoneId }, _max: { position: true } });
        const created: StationDto[] = [];
        for (let i = 0; i < dto.count; i++) {
          const code = `${dto.prefix}-${String(dto.startNumber + i).padStart(2, '0')}`;
          const s = await tx.station.create({ data: {
            zoneId: dto.zoneId, code, name: `Máy ${code}`, position: (last._max.position ?? -1) + i + 1,
            seat: { create: { zoneId: dto.zoneId, code: `S-${code}` } },
          }, include: INCLUDE });
          await this.audit.log({ actorId, action: 'STATION_CHANGED', entityType: 'station', entityId: s.id, after: snapshot(s) }, tx);
          created.push(toStationDto(s));
        }
        return created;
      }, { timeout: 30_000 });
    } catch (e) {
      if (isUniqueViolation(e)) throw Errors.conflict('CONFLICT', 'Có mã máy hoặc ghế đã tồn tại. Hãy đổi tiền tố hoặc số bắt đầu');
      throw e;
    }
  }

  /** Gán/bỏ gán ghế (1 máy ↔ 1 ghế). Ghế đang thuộc máy khác → 409 SEAT_ASSIGNED. */
  async assignSeat(actorId: string, id: string, seatId: string | null): Promise<StationDto> {
    const before = await this.findOrThrow(id);
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (seatId) {
          const seat = await tx.seat.findUnique({ where: { id: seatId } });
          if (!seat) throw Errors.notFound('Không tìm thấy ghế');
          if (seat.stationId && seat.stationId !== id) throw Errors.conflict('SEAT_ASSIGNED', 'Ghế đã được gán cho máy khác');
        }
        await tx.seat.updateMany({ where: { stationId: id, ...(seatId ? { id: { not: seatId } } : {}) }, data: { stationId: null } });
        if (seatId) await tx.seat.update({ where: { id: seatId }, data: { stationId: id } });
        const s = await tx.station.findUniqueOrThrow({ where: { id }, include: INCLUDE });
        await this.audit.log({ actorId, action: 'STATION_CHANGED', entityType: 'station', entityId: id, before: snapshot(before), after: snapshot(s) }, tx);
        return toStationDto(s);
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw Errors.conflict('SEAT_ASSIGNED', 'Ghế đã được gán cho máy khác');
      throw e;
    }
  }

  /** Bật/tắt bảo trì. Không cho bật khi máy đang có phiên mở (khóa dòng station để tránh race với mở phiên). */
  async setMaintenance(actorId: string, id: string, status: 'NORMAL' | 'MAINTENANCE', reason?: string): Promise<StationDto> {
    await this.findOrThrow(id);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM stations WHERE id = ${id}::uuid FOR UPDATE`;
      const before = await tx.station.findUniqueOrThrow({ where: { id }, include: INCLUDE });
      if (status === 'MAINTENANCE') {
        const open = await tx.gamingSession.count({ where: { stationId: id, status: { in: ['ACTIVE', 'PAUSED'] } } });
        if (open > 0) throw Errors.conflict('STATION_BUSY', 'Máy đang có phiên chơi, hãy kết thúc phiên trước');
      }
      const s = await tx.station.update({
        where: { id },
        data: { maintenanceStatus: status, maintenanceReason: status === 'MAINTENANCE' ? reason || null : null },
        include: INCLUDE,
      });
      await this.audit.log(
        {
          actorId,
          action: 'STATION_MAINTENANCE_CHANGED',
          entityType: 'station',
          entityId: id,
          before: { maintenanceStatus: before.maintenanceStatus, reason: before.maintenanceReason },
          after: { maintenanceStatus: s.maintenanceStatus, reason: s.maintenanceReason },
        },
        tx,
      );
      return toStationDto(s);
    });
  }

  private async findOrThrow(id: string): Promise<StationRow> {
    const s = await this.prisma.station.findUnique({ where: { id }, include: INCLUDE });
    if (!s) throw Errors.notFound('Không tìm thấy máy');
    return s;
  }

  private async assertZone(zoneId: string): Promise<void> {
    if (!(await this.prisma.zone.findUnique({ where: { id: zoneId } }))) throw Errors.notFound('Không tìm thấy khu');
  }
}
