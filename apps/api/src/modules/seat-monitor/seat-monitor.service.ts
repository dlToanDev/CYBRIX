import { Inject, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ENV, Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { Clock } from '../../common/clock';
import { AlertsService } from '../alerts/alerts.service';
import { EventsService } from '../events/events.service';
import { StreamEventType, StreamService } from '../stream/stream.service';
@Injectable()
export class SeatMonitorService implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private pending?: Promise<unknown>;
  private readonly logger = new Logger(SeatMonitorService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertsService,
    private readonly events: EventsService,
    private readonly stream: StreamService,
    private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}
  onApplicationBootstrap() {
    if (this.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      if (this.pending) return;
      this.pending = this.tick(this.clock.now())
        .catch(() => this.logger.error('Seat monitor failed'))
        .finally(() => {
          this.pending = undefined;
        });
    }, this.env.SEAT_MONITOR_INTERVAL_MS);
    this.timer.unref();
  }
  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.pending;
  }
  async tick(now: Date) {
    const notifications: { type: StreamEventType; payload: object }[] = [];
    const counts = await this.prisma.$transaction(
      async (tx) => {
        const counts = { mismatchesRaised: 0, camerasMarkedStale: 0, emptyWithSession: 0 };
        const [lock] = await tx.$queryRaw<
          { locked: boolean }[]
        >`SELECT pg_try_advisory_xact_lock(hashtext('cyberguard-seat-monitor')) AS locked`;
        if (!lock.locked) return counts;
        // All writers acquire camera before seat; consistent order avoids deadlocks.
        await tx.$queryRaw`SELECT id FROM cameras WHERE status = 'ACTIVE' ORDER BY id FOR UPDATE`;
        const stale = await tx.camera.findMany({
          where: {
            status: 'ACTIVE',
            health: { not: 'STALE' },
            lastSeenAt: { lt: new Date(now.getTime() - this.env.CAMERA_STALE_SECONDS * 1000) },
          },
        });
        for (const camera of stale) {
          await tx.camera.update({ where: { id: camera.id }, data: { health: 'STALE' } });
          await tx.seatCurrentState.updateMany({
            where: { cameraId: camera.id },
            data: { occupancy: 'UNKNOWN', confidence: 0, occupiedSince: null, stateSince: now },
          });
          const evidence = { cameraCode: camera.code, lastSeenAt: camera.lastSeenAt!.toISOString() };
          const { alert, created } = await this.alerts.createIfAbsent(
            {
              alertKey: `camera-stale:${camera.id}:${camera.lastSeenAt!.toISOString()}`,
              category: 'OPERATIONAL',
              type: 'CAMERA_DISCONNECTED',
              severity: 'LOW',
              entityType: 'camera',
              entityId: camera.id,
              summary: 'Camera mất tín hiệu — cần kiểm tra',
              evidence,
            },
            tx,
          );
          if (created) {
            await this.events.record(
              {
                eventType: 'CAMERA_DISCONNECTED',
                entityType: 'camera',
                entityId: camera.id,
                occurredAt: now,
                metadata: evidence,
              },
              tx,
            );
            notifications.push({ type: 'alert.created', payload: { id: alert.id } });
          }
          notifications.push({ type: 'seat.updated', payload: { cameraId: camera.id } });
          counts.camerasMarkedStale++;
        }
        const states = await tx.seatCurrentState.findMany({
          where: { occupancy: { in: ['EMPTY', 'OCCUPIED'] }, camera: { status: 'ACTIVE', health: 'OK' } },
          include: {
            seat: {
              include: {
                station: { include: { sessions: { where: { status: { in: ['ACTIVE', 'PAUSED'] } } } } },
              },
            },
          },
        });
        for (const state of states) {
          if (now.getTime() - state.stateSince.getTime() < this.env.SEAT_MISMATCH_THRESHOLD_SECONDS * 1000)
            continue;
          const sessions = state.seat.station?.sessions ?? [];
          const source = state.source === 'SIMULATED' ? ('SIMULATED' as const) : ('VISION' as const);
          const evidence = {
            seatCode: state.seat.code,
            stationCode: state.seat.station?.code ?? null,
            source: state.source,
            stateSince: state.stateSince.toISOString(),
            durationSeconds: Math.floor((now.getTime() - state.stateSince.getTime()) / 1000),
          };
          if (state.occupancy === 'OCCUPIED' && sessions.length === 0 && state.seat.stationId) {
            const { alert, created } = await this.alerts.createIfAbsent(
              {
                alertKey: `mismatch:${state.seatId}:${state.occupiedSince!.toISOString()}`,
                category: 'OPERATIONAL',
                type: 'SEAT_OCCUPIED_NO_SESSION',
                severity: 'LOW',
                entityType: 'seat',
                entityId: state.seatId,
                summary: 'Ghế có người nhưng chưa có phiên — cần kiểm tra',
                evidence,
              },
              tx,
            );
            if (created) {
              await this.events.record(
                {
                  eventType: 'SEAT_OCCUPIED_NO_SESSION',
                  source,
                  entityType: 'seat',
                  entityId: state.seatId,
                  occurredAt: now,
                  metadata: evidence,
                },
                tx,
              );
              notifications.push({ type: 'alert.created', payload: { id: alert.id } });
              counts.mismatchesRaised++;
            }
          }
          const active = sessions.find((s) => s.status === 'ACTIVE');
          if (state.occupancy === 'EMPTY' && active) {
            const eventId = `empty:${state.seatId}:${state.stateSince.toISOString()}:${active.id}`;
            if (!(await tx.systemEvent.findUnique({ where: { eventId } }))) {
              await this.events.record(
                {
                  eventId,
                  eventType: 'SEAT_EMPTY_WITH_SESSION',
                  source,
                  severity: 'INFO',
                  entityType: 'seat',
                  entityId: state.seatId,
                  occurredAt: now,
                  metadata: { ...evidence, sessionId: active.id },
                },
                tx,
              );
              notifications.push({ type: 'seat.updated', payload: { seatId: state.seatId } });
              counts.emptyWithSession++;
            }
          }
        }
        return counts;
      },
      { timeout: 5_000 },
    );
    notifications.forEach((n) => this.stream.publish(n.type, n.payload));
    return counts;
  }
}
