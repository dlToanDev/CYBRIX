import { Inject, Injectable } from '@nestjs/common';
import { ENV, Env } from '../../config/env';
import { Clock } from '../../common/clock';
import type { UserActor } from '../../common/actor';
import { PrismaService } from '../../prisma/prisma.service';
import { computeActiveSeconds } from '../billing/billing';

interface Row {
  zone_id: string;
  zone_code: string;
  zone_name: string;
  floor_layout: unknown;
  layout_version: number;
  station_id: string | null;
  station_code: string;
  station_name: string;
  maintenance_status: 'NORMAL' | 'MAINTENANCE';
  position: number;
  seat_id: string | null;
  seat_code: string | null;
  occupancy: 'EMPTY' | 'OCCUPIED' | 'UNKNOWN' | null;
  confidence: number | null;
  last_observed_at: Date | null;
  state_since: Date | null;
  source: string | null;
  session_id: string | null;
  session_status: 'ACTIVE' | 'PAUSED' | null;
  started_at: Date | null;
  paused_at: Date | null;
  total_paused_seconds: number | null;
  price_snapshot_vnd: number | null;
  customer_id: string | null;
  customer_name: string | null;
  unread_messages: number;
  pending_orders: number;
}

/** Read model sơ đồ phòng máy: MỘT truy vấn SQL (zones × stations × seat × phiên mở). */
@Injectable()
export class FloorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async floorPlan(actor?: UserActor) {
    const userId = actor?.id ?? null;
    const canChat = actor?.permissions.has('chat.manage') ?? false;
    const canOrders = actor?.permissions.has('orders.manage') ?? false;
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT z.id AS zone_id, z.code AS zone_code, z.name AS zone_name, z.floor_layout, z.layout_version,
             s.id AS station_id, s.code AS station_code, s.name AS station_name, s.maintenance_status, s.position,
             se.id AS seat_id, se.code AS seat_code,
             scs.occupancy, scs.confidence::float8 AS confidence, scs.last_observed_at, scs.state_since, scs.source,
             gs.id AS session_id, gs.status AS session_status, gs.started_at, gs.paused_at, gs.total_paused_seconds,
             gs.price_snapshot_vnd, c.id AS customer_id, c.display_name AS customer_name,
             unread.count AS unread_messages, COALESCE(pending.count, 0)::int AS pending_orders
        FROM zones z
   LEFT JOIN stations s ON s.zone_id = z.id
   LEFT JOIN seats se ON se.station_id = s.id
   LEFT JOIN seat_current_states scs ON scs.seat_id = se.id
   LEFT JOIN gaming_sessions gs ON gs.station_id = s.id AND gs.status IN ('ACTIVE', 'PAUSED')
   LEFT JOIN customers c ON c.id = gs.customer_id
   LEFT JOIN LATERAL (
      SELECT count(*)::int AS count FROM chat_messages m
      LEFT JOIN chat_reads r ON r.session_id = m.session_id AND r.user_id = ${userId}::uuid
      WHERE ${canChat} AND m.session_id = gs.id AND m.sender_id <> ${userId}::uuid
        AND m.sequence > COALESCE(r.last_read_sequence, 0)
   ) unread ON true
   LEFT JOIN (
      SELECT os.station_id, count(*)::int AS count
      FROM service_orders o JOIN gaming_sessions os ON os.id = o.session_id
      WHERE ${canOrders} AND o.status = 'PENDING'
      GROUP BY os.station_id
   ) pending ON pending.station_id = s.id
    ORDER BY z.code, s.position, s.code`;
    const now = this.clock.now();
    const zones = new Map<string, { id: string; code: string; name: string; floorLayout: unknown; layoutVersion: number; stations: unknown[] }>();
    for (const r of rows) {
      let z = zones.get(r.zone_id);
      if (!z) zones.set(r.zone_id, (z = { id: r.zone_id, code: r.zone_code, name: r.zone_name, floorLayout: r.floor_layout, layoutVersion: r.layout_version, stations: [] }));
      if (!r.station_id) continue;
      z.stations.push({
        id: r.station_id,
        code: r.station_code,
        name: r.station_name,
        maintenanceStatus: r.maintenance_status,
        notifications: { unreadMessages: r.unread_messages, pendingOrders: r.pending_orders },
        session: r.session_id
          ? {
              id: r.session_id,
              status: r.session_status,
              startedAt: r.started_at!.toISOString(),
              customerId: r.customer_id,
              customerName: r.customer_name,
              priceSnapshotVnd: r.price_snapshot_vnd,
              elapsedSeconds: computeActiveSeconds(r.started_at!, now, r.total_paused_seconds ?? 0, r.paused_at),
            }
          : null,
        seat: r.seat_id ? { id: r.seat_id, code: r.seat_code, occupancy: r.occupancy ?? 'UNKNOWN', confidence: r.confidence, lastObservedAt: r.last_observed_at?.toISOString() ?? null, source: r.source,
          hint: r.state_since && now.getTime()-r.state_since.getTime() >= this.env.SEAT_MISMATCH_THRESHOLD_SECONDS*1000
            ? (r.occupancy==='EMPTY' && r.session_status==='ACTIVE' ? 'SEAT_EMPTY_WITH_SESSION' : r.occupancy==='OCCUPIED' && !r.session_id ? 'SEAT_OCCUPIED_NO_SESSION' : null) : null
        } : null,
      });
    }
    return { zones: [...zones.values()], generatedAt: now.toISOString() };
  }
}
