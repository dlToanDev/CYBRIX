import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Errors } from '../../common/errors';
import { isCalendarDate, VN_UTC_OFFSET_MS, vnDayStart, vnNextDayStart } from '../../common/util/vn-date';
import { PrismaService } from '../../prisma/prisma.service';
import { AnalyticsOverviewDto } from './analytics.dto';
import { buildEventWhere, EventFilterOptions, EventLogFilter } from './event-filter';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_RANGE_MS = 7 * DAY_MS;
const MAX_RANGE_MS = 31 * DAY_MS;
type SeverityKey = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

const AUTH_EVENT_TYPES = ['AUTH_LOGIN_SUCCESS', 'AUTH_LOGIN_FAILED', 'ACCESS_DENIED'] as const;

/**
 * Phạm vi từng chỉ số của /analytics/overview (đồng bộ với docs/api/openapi.yaml và UI):
 * - Theo bộ lọc log (from/to/severity/source/zone/eventType): loginFailures, deniedRatio, seatMismatches,
 *   eventsByHour, loginFailureHistogram, topAccounts, isSimulatedIncluded.
 * - Trạng thái hiện tại, KHÔNG theo bộ lọc log: activeSessions (chỉ áp dụng zone qua máy của phiên), openAlerts.
 * - Theo thời gian tạo cảnh báo trong [from, to), không áp dụng severity/source/zone/eventType: alertResolution.
 */
export const OVERVIEW_SCOPE = {
  logFiltered: [
    'kpis.loginFailures',
    'kpis.deniedRatio',
    'kpis.seatMismatches',
    'eventsByHour',
    'eventsByDay',
    'eventsByType',
    'eventsBySeverity',
    'eventsBySource',
    'activityHeatmap',
    'totalEvents',
    'loginFailureHistogram',
    'topAccounts',
    'isSimulatedIncluded',
  ],
  currentState: ['kpis.activeSessions', 'kpis.openAlerts'],
  alertCreatedInRange: ['alertResolution'],
} as const;

/** Chuẩn hóa from/to về khoảng nửa mở [from, to). Ngày lịch hiểu theo Asia/Ho_Chi_Minh. */
export function resolveOverviewRange(q: Pick<AnalyticsOverviewDto, 'from' | 'to'>, now = new Date()) {
  const parse = (v: string, end: boolean): Date => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      if (!isCalendarDate(v)) throw Errors.unprocessable('VALIDATION_FAILED', 'Ngày không hợp lệ');
      return end ? vnNextDayStart(v) : vnDayStart(v);
    }
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) throw Errors.unprocessable('VALIDATION_FAILED', 'Thời gian không hợp lệ');
    return d;
  };
  const to = q.to ? parse(q.to, true) : now;
  const from = q.from ? parse(q.from, false) : new Date(to.getTime() - DEFAULT_RANGE_MS);
  if (from.getTime() >= to.getTime()) {
    throw Errors.unprocessable(
      'VALIDATION_FAILED',
      'Khoảng thời gian không hợp lệ: từ ngày lớn hơn đến ngày',
    );
  }
  if (to.getTime() - from.getTime() > MAX_RANGE_MS) {
    throw Errors.unprocessable('VALIDATION_FAILED', 'Khoảng thời gian tối đa là 31 ngày');
  }
  return { from, to };
}

export function maskAccount(actor: string): string {
  return actor.length > 2 ? `${actor[0]}***${actor[actor.length - 1]}` : 'user_***';
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private async countEvents(filter: EventLogFilter, opts: EventFilterOptions = {}): Promise<number> {
    const [row] = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count FROM system_events e ${buildEventWhere(filter, opts)}
    `;
    return Number(row?.count ?? 0);
  }

  async getOverview(q: AnalyticsOverviewDto) {
    const { from, to } = resolveOverviewRange(q);
    const filter: EventLogFilter = {
      from,
      to,
      severity: q.severity,
      source: q.source,
      zone: q.zone,
      eventType: q.eventType,
    };

    // Trạng thái hiện tại: phiên ACTIVE (lọc zone qua máy của phiên) và cảnh báo OPEN.
    const activeSessionWhere: Prisma.GamingSessionWhereInput = {
      status: 'ACTIVE',
      ...(q.zone ? { station: { zone: { code: q.zone } } } : {}),
    };

    const [activeSessions, openAlerts, loginFailures, deniedCount, totalAuth, seatMismatches, simCount] =
      await Promise.all([
        this.prisma.gamingSession.count({ where: activeSessionWhere }),
        this.prisma.securityAlert.count({ where: { status: 'OPEN' } }),
        this.countEvents(filter, { eventTypes: ['AUTH_LOGIN_FAILED'] }),
        this.countEvents(filter, { eventTypes: ['ACCESS_DENIED'] }),
        this.countEvents(filter, { eventTypes: AUTH_EVENT_TYPES }),
        this.countEvents(filter, { eventTypes: ['SEAT_OCCUPIED_NO_SESSION'] }),
        this.countEvents(filter, { source: 'SIMULATED' }),
      ]);

    const deniedRatio = totalAuth > 0 ? Number((deniedCount / totalAuth).toFixed(4)) : 0;

    // Sự kiện theo giờ (Asia/Ho_Chi_Minh).
    const hourMap: Record<number, Record<SeverityKey, number>> = {};
    for (let h = 0; h < 24; h++) hourMap[h] = { INFO: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
    const rawHourly = await this.prisma.$queryRaw<{ hour: number; severity: string; count: bigint }[]>`
      SELECT
        EXTRACT(HOUR FROM e.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS hour,
        e.severity::text AS severity,
        COUNT(*)::bigint AS count
      FROM system_events e
      ${buildEventWhere(filter)}
      GROUP BY 1, 2
    `;
    for (const r of rawHourly) {
      const s = r.severity as SeverityKey;
      if (hourMap[r.hour] && hourMap[r.hour][s] !== undefined) hourMap[r.hour][s] = Number(r.count);
    }
    const eventsByHour = Object.entries(hourMap).map(([h, counts]) => ({ hour: Number(h), ...counts }));

    // Các biểu đồ chuyên sâu dùng cùng WHERE để mọi tổng số khớp bộ lọc log.
    const [rawDayHours, rawTypes, rawSources] = await Promise.all([
      this.prisma.$queryRaw<{ day: string; hour: number; count: bigint }[]>`
        SELECT
          TO_CHAR(e.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day,
          EXTRACT(HOUR FROM e.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS hour,
          COUNT(*)::bigint AS count
        FROM system_events e ${buildEventWhere(filter)}
        GROUP BY 1, 2 ORDER BY 1, 2
      `,
      this.prisma.$queryRaw<{ name: string; count: bigint }[]>`
        SELECT e.event_type AS name, COUNT(*)::bigint AS count
        FROM system_events e ${buildEventWhere(filter)}
        GROUP BY 1 ORDER BY count DESC, name ASC
      `,
      this.prisma.$queryRaw<{ name: string; count: bigint }[]>`
        SELECT e.source::text AS name, COUNT(*)::bigint AS count
        FROM system_events e ${buildEventWhere(filter)}
        GROUP BY 1 ORDER BY count DESC, name ASC
      `,
    ]);
    const firstLocalDay = new Date(from.getTime() + VN_UTC_OFFSET_MS).toISOString().slice(0, 10);
    const lastLocalDay = new Date(to.getTime() - 1 + VN_UTC_OFFSET_MS).toISOString().slice(0, 10);
    const dayMap = new Map<string, { day: string; count: number; hours: number[] }>();
    for (
      let at = Date.parse(`${firstLocalDay}T00:00:00Z`), end = Date.parse(`${lastLocalDay}T00:00:00Z`);
      at <= end;
      at += DAY_MS
    ) {
      const day = new Date(at).toISOString().slice(0, 10);
      dayMap.set(day, { day, count: 0, hours: Array.from({ length: 24 }, () => 0) });
    }
    for (const row of rawDayHours) {
      const day = dayMap.get(row.day);
      if (day && row.hour >= 0 && row.hour < 24) {
        day.hours[row.hour] = Number(row.count);
        day.count += Number(row.count);
      }
    }
    const activityHeatmap = [...dayMap.values()];
    const eventsByDay = activityHeatmap.map(({ day, count }) => ({ day, count }));
    const eventsByType = rawTypes.map(({ name, count }) => ({ name, count: Number(count) }));
    const eventsBySource = rawSources.map(({ name, count }) => ({ name, count: Number(count) }));
    const eventsBySeverity = (['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((name) => ({
      name,
      count: eventsByHour.reduce((sum, row) => sum + row[name], 0),
    }));
    const totalEvents = eventsByDay.reduce((sum, row) => sum + row.count, 0);

    // Histogram đăng nhập thất bại theo tài khoản (AUTH_LOGIN_FAILED ∩ eventType người dùng chọn).
    const rawUserFails = await this.prisma.$queryRaw<{ user_key: string; count: bigint }[]>`
      SELECT COALESCE(e.metadata->>'username', e.actor_id, 'anonymous') AS user_key, COUNT(*)::bigint AS count
      FROM system_events e
      ${buildEventWhere(filter, { eventTypes: ['AUTH_LOGIN_FAILED'] })}
      GROUP BY 1
    `;
    let b02 = 0,
      b35 = 0,
      b6plus = 0;
    for (const u of rawUserFails) {
      const c = Number(u.count);
      if (c <= 2) b02++;
      else if (c <= 5) b35++;
      else b6plus++;
    }
    const loginFailureHistogram = [
      { bucket: '0-2', count: b02 },
      { bucket: '3-5', count: b35 },
      { bucket: '6+', count: b6plus },
    ];

    // Top tài khoản (BẮT BUỘC che danh tính).
    const rawTop = await this.prisma.$queryRaw<{ actor: string; count: bigint }[]>`
      SELECT e.actor_id AS actor, COUNT(*)::bigint AS count
      FROM system_events e
      ${buildEventWhere(filter)} AND e.actor_id IS NOT NULL
      GROUP BY 1
      ORDER BY count DESC, actor ASC
      LIMIT 5
    `;
    const topAccounts = rawTop.map((r) => ({ masked: maskAccount(r.actor), count: Number(r.count) }));

    // Thời gian xử lý cảnh báo: cảnh báo tạo trong [from, to) đã được đóng.
    const resolvedAlerts = await this.prisma.securityAlert.findMany({
      where: { resolvedAt: { not: null }, createdAt: { gte: from, lt: to } },
      select: { createdAt: true, resolvedAt: true },
    });
    const durationsMinutes = resolvedAlerts
      .map((a) => Math.max(0, (a.resolvedAt!.getTime() - a.createdAt.getTime()) / 60000))
      .sort((a, b) => a - b);
    let medianMinutes = 0;
    let p90Minutes = 0;
    if (durationsMinutes.length > 0) {
      const mid = Math.floor(durationsMinutes.length / 2);
      medianMinutes = Math.round(
        durationsMinutes.length % 2 !== 0
          ? durationsMinutes[mid]
          : (durationsMinutes[mid - 1] + durationsMinutes[mid]) / 2,
      );
      const p90Idx = Math.min(durationsMinutes.length - 1, Math.floor(durationsMinutes.length * 0.9));
      p90Minutes = Math.round(durationsMinutes[p90Idx]);
    }

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      kpis: { activeSessions, loginFailures, openAlerts, deniedRatio, seatMismatches },
      eventsByHour,
      totalEvents,
      eventsByDay,
      eventsByType,
      eventsBySeverity,
      eventsBySource,
      activityHeatmap,
      loginFailureHistogram,
      topAccounts,
      alertResolution: { medianMinutes, p90Minutes },
      // Chỉ true khi có log mô phỏng thực sự nằm trong tập đã lọc.
      isSimulatedIncluded: simCount > 0,
      scope: OVERVIEW_SCOPE,
    };
  }
}
