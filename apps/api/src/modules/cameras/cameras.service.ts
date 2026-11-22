import { Injectable } from '@nestjs/common';
import { Camera } from '@prisma/client';
import { Errors } from '../../common/errors';
import { encryptSecret, decryptSecret, maskSourceRef } from '../../common/util/secret-box';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StreamService } from '../stream/stream.service';
import { CreateCameraDto, RegionDto, UpdateCameraDto } from './cameras.dto';
import { validPolygon } from './geometry';
@Injectable()
export class CamerasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly stream: StreamService,
  ) {}
  toDto(c: Camera) {
    return {
      id: c.id,
      code: c.code,
      name: c.name,
      sourceType: c.sourceType,
      sourceRefMasked: maskSourceRef(decryptSecret(c.sourceRefEncrypted), c.sourceType),
      status: c.status,
      lastSeenAt: c.lastSeenAt,
      health: c.health,
      createdAt: c.createdAt,
    };
  }
  async list() {
    return (await this.prisma.camera.findMany({ orderBy: { code: 'asc' } })).map((c) => this.toDto(c));
  }
  async create(actorId: string, dto: CreateCameraDto) {
    this.validateSource(dto.sourceType, dto.sourceRef);
    const result = await this.prisma.$transaction(async (tx) => {
      const c = await tx.camera.create({
        data: {
          code: dto.code,
          name: dto.name,
          sourceType: dto.sourceType,
          sourceRefEncrypted: encryptSecret(dto.sourceRef),
        },
      });
      const safe = this.toDto(c);
      await this.audit.log(
        { actorId, action: 'CAMERA_CONFIG_CHANGED', entityType: 'camera', entityId: c.id, after: safe },
        tx,
      );
      return safe;
    });
    return result;
  }
  async update(actorId: string, id: string, dto: UpdateCameraDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM cameras WHERE id = ${id}::uuid FOR UPDATE`;
      const before = await tx.camera.findUnique({ where: { id } });
      if (!before) throw Errors.notFound();
      if (dto.sourceType && dto.sourceType !== before.sourceType && !dto.sourceRef)
        throw Errors.unprocessable('VALIDATION_FAILED', 'Cần nhập nguồn khi đổi loại camera');
      if (dto.sourceRef) this.validateSource(dto.sourceType ?? before.sourceType, dto.sourceRef);
      const c = await tx.camera.update({
        where: { id },
        data: {
          name: dto.name,
          sourceType: dto.sourceType,
          status: dto.status,
          ...(dto.sourceRef ? { sourceRefEncrypted: encryptSecret(dto.sourceRef) } : {}),
        },
      });
      if (
        dto.status === 'DISABLED' ||
        dto.sourceRef ||
        (dto.sourceType && dto.sourceType !== before.sourceType)
      ) {
        await tx.seatCurrentState.updateMany({
          where: { cameraId: id },
          data: { occupancy: 'UNKNOWN', confidence: 0, occupiedSince: null, stateSince: new Date() },
        });
        await tx.camera.update({ where: { id }, data: { health: 'UNKNOWN', lastSeenAt: null } });
        c.health = 'UNKNOWN';
        c.lastSeenAt = null;
      }
      await this.audit.log(
        {
          actorId,
          action: 'CAMERA_CONFIG_CHANGED',
          entityType: 'camera',
          entityId: id,
          before: this.toDto(before),
          after: this.toDto(c),
        },
        tx,
      );
      return this.toDto(c);
    });
    this.stream.publish('seat.updated', { cameraId: id });
    return result;
  }
  private validateSource(type: string, source: string) {
    if (type === 'RTSP') {
      try {
        if (new URL(source).protocol !== 'rtsp:') throw new Error();
      } catch {
        throw Errors.unprocessable('VALIDATION_FAILED', 'Nguồn RTSP không hợp lệ');
      }
    }
  }
  async regions(cameraId: string) {
    if (!(await this.prisma.camera.findUnique({ where: { id: cameraId } }))) throw Errors.notFound();
    return this.prisma.cameraSeatRegion.findMany({
      where: { cameraId },
      include: { seat: { select: { code: true } } },
      orderBy: { id: 'asc' },
    });
  }
  async setRegion(actorId: string, dto: RegionDto) {
    if (!validPolygon(dto.polygon))
      throw Errors.unprocessable('VALIDATION_FAILED', 'ROI phải là đa giác đơn, 3–20 điểm, tọa độ 0–1');
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM cameras WHERE id = ${dto.cameraId}::uuid FOR UPDATE`;
      if (
        !(await tx.camera.findUnique({ where: { id: dto.cameraId } })) ||
        !(await tx.seat.findUnique({ where: { id: dto.seatId } }))
      )
        throw Errors.notFound();
      const where = { cameraId_seatId: { cameraId: dto.cameraId, seatId: dto.seatId } };
      const before = await tx.cameraSeatRegion.findUnique({ where });
      const region = await tx.cameraSeatRegion.upsert({
        where,
        create: dto,
        update: { polygon: dto.polygon },
      });
      await this.audit.log(
        {
          actorId,
          action: 'CAMERA_CONFIG_CHANGED',
          entityType: 'camera-seat-region',
          entityId: region.id,
          before: before ?? undefined,
          after: region,
        },
        tx,
      );
      return region;
    });
  }
  async states() {
    const seats = await this.prisma.seat.findMany({
      include: { currentState: true },
      orderBy: { code: 'asc' },
    });
    return seats.map((s) => ({
      seatId: s.id,
      seatCode: s.code,
      stationId: s.stationId,
      occupancy: s.currentState?.occupancy ?? 'UNKNOWN',
      confidence: s.currentState ? Number(s.currentState.confidence) : null,
      lastObservedAt: s.currentState?.lastObservedAt ?? null,
      source: s.currentState?.source ?? null,
      cameraId: s.currentState?.cameraId ?? null,
    }));
  }
}
