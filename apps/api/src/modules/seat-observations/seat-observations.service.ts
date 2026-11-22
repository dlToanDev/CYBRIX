import { Injectable } from '@nestjs/common';
import { SeatOccupancy, ObservationSource } from '@prisma/client';
import Ajv from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import schema from '@cyberguard/shared-contracts/schemas/seat-observation.schema.json';
import { Clock } from '../../common/clock';
import { Errors } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsService } from '../events/events.service';
import { StreamService } from '../stream/stream.service';
interface Observation {
  schema_version: string;
  event_id: string;
  camera_id: string;
  seat_id: string;
  occupancy: SeatOccupancy;
  confidence: number;
  observed_at: string;
  source: ObservationSource;
}
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
const validate = ajv.compile<Observation>(schema);
export interface ObservationResult {
  eventId: string | null;
  status: 'accepted' | 'duplicate' | 'stale' | 'rejected';
  reason?: string;
}
@Injectable()
export class SeatObservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly stream: StreamService,
    private readonly clock: Clock,
  ) {}
  async ingest(body: unknown) {
    let observations: unknown[];
    if (body && typeof body === 'object' && 'observations' in body) {
      if (Object.keys(body).length !== 1 || !Array.isArray(body.observations))
        throw Errors.unprocessable('VALIDATION_FAILED', 'Danh sách quan sát không hợp lệ');
      observations = body.observations;
    } else observations = [body];
    if (!observations.length || observations.length > 100)
      throw Errors.unprocessable('VALIDATION_FAILED', 'Mỗi lần gửi từ 1 đến 100 quan sát');
    const results: ObservationResult[] = [];
    for (const raw of observations) {
      const eventId =
        raw && typeof raw === 'object' && 'event_id' in raw && typeof raw.event_id === 'string'
          ? raw.event_id
          : null;
      if (!validate(raw)) {
        results.push({ eventId, status: 'rejected', reason: 'VALIDATION_FAILED' });
        continue;
      }
      const now = this.clock.now();
      const observedAt = new Date(raw.observed_at);
      if (
        observedAt.getTime() > now.getTime() + 60_000 ||
        observedAt.getTime() < now.getTime() - 86_400_000
      ) {
        results.push({ eventId, status: 'rejected', reason: 'OBSERVATION_TIME_OUT_OF_RANGE' });
        continue;
      }
      const result = await this.prisma.$transaction(async (tx) => {
        // Lock camera before seat, same order as camera configuration and monitor.
        await tx.$queryRaw`SELECT id FROM cameras WHERE code = ${raw.camera_id} FOR UPDATE`;
        const camera = await tx.camera.findUnique({ where: { code: raw.camera_id } });
        const seat = await tx.seat.findUnique({ where: { code: raw.seat_id } });
        if (
          !camera ||
          !seat ||
          camera.status !== 'ACTIVE' ||
          !(await tx.cameraSeatRegion.findUnique({
            where: { cameraId_seatId: { cameraId: camera.id, seatId: seat.id } },
          }))
        )
          return { eventId, status: 'rejected', reason: 'SEAT_CAMERA_MISMATCH' } as ObservationResult;
        await tx.$queryRaw`SELECT id FROM seats WHERE id = ${seat.id}::uuid FOR UPDATE`;
        if (await tx.seatObservation.findUnique({ where: { eventId: raw.event_id } }))
          return { eventId, status: 'duplicate' } as ObservationResult;
        const before = await tx.seatCurrentState.findUnique({ where: { seatId: seat.id } });
        const stale = !!before && observedAt <= before.lastObservedAt;
        // createMany skipDuplicates is safe when another camera concurrently submits same event ID.
        const inserted = await tx.seatObservation.createMany({
          data: [
            {
              eventId: raw.event_id,
              cameraId: camera.id,
              seatId: seat.id,
              occupancy: raw.occupancy,
              confidence: raw.confidence,
              observedAt,
              receivedAt: now,
              source: raw.source,
              isStale: stale,
            },
          ],
          skipDuplicates: true,
        });
        if (!inserted.count) return { eventId, status: 'duplicate' } as ObservationResult;
        // Receipt liveness is independent of whether this observation wins seat-state precedence.
        await tx.camera.update({ where: { id: camera.id }, data: { lastSeenAt: now, health: 'OK' } });
        if (stale) return { eventId, status: 'stale' } as ObservationResult;
        const changed = !before || before.occupancy !== raw.occupancy;
        const data = {
          cameraId: camera.id,
          occupancy: raw.occupancy,
          confidence: raw.confidence,
          lastObservedAt: observedAt,
          stateSince: changed ? observedAt : before.stateSince,
          occupiedSince: raw.occupancy === 'OCCUPIED' ? (changed ? observedAt : before.occupiedSince) : null,
          source: raw.source,
        };
        await tx.seatCurrentState.upsert({
          where: { seatId: seat.id },
          create: { seatId: seat.id, ...data },
          update: data,
        });
        if (changed)
          await this.events.record(
            {
              eventType: 'SEAT_OCCUPANCY_CHANGED',
              source: raw.source === 'SIMULATED' ? 'SIMULATED' : 'VISION',
              entityType: 'seat',
              entityId: seat.id,
              occurredAt: now,
              metadata: {
                seatCode: seat.code,
                cameraCode: camera.code,
                occupancy: raw.occupancy,
                confidence: raw.confidence,
                observedAt: raw.observed_at,
                source: raw.source,
              },
            },
            tx,
          );
        return { eventId, status: 'accepted' } as ObservationResult;
      });
      // Publish only after transaction commit; heartbeat also refreshes confidence and timestamps.
      if (result.status === 'accepted') this.stream.publish('seat.updated', { seatCode: raw.seat_id });
      results.push(result);
    }
    return { results };
  }
}
