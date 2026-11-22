import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Errors } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AnalyticsOverviewDto } from './analytics.dto';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(q: AnalyticsOverviewDto) {
    const toDt = q.to ? new Date(q.to) : new Date();
    const fromDt = q.from
      ? new Date(q.from)
      : new Date(toDt.getTime() - 7 * 24 * 60 * 60 * 1000);

    if (fromDt.getTime() > toDt.getTime()) {
      throw Errors.unprocessable('VALIDATION_FAILED', 'Khoảng thời gian không hợp lệ');
    }

    const durationMs = toDt.getTime() - fromDt.getTime();
    const maxDurationMs = 31 * 24 * 60 * 60 * 1000;
    if (durationMs > maxDurationMs) {
      throw Errors.unprocessable('VALIDATION_FAILED', 'Khoảng thời gian tối đa là 31 ngày');
    }

    const where: Prisma.SystemEventWhereInput = {
      occurredAt: { gte: fromDt, lte: toDt },
      severity: q.severity,
      source: q.source,
      eventType: q.eventType,
      ...(q.zone ? { metadata: { path: ['zoneCode'], equals: q.zone } } : {}),
    };

    // 1. KPIs
    const [activeSessions, openAlerts, loginFailures, deniedCount, totalAuth, seatMismatches] =
      await Promise.all([
        this.prisma.gamingSession.count({ where: { status: 'ACTIVE' } }),
        this.prisma.securityAlert.count({ where: { status: 'OPEN' } }),
        this.prisma.systemEvent.count({ where: { ...where, eventType: 'AUTH_LOGIN_FAILED' } }),
        this.prisma.systemEvent.count({ where: { ...where, eventType: 'ACCESS_DENIED' } }),
        this.prisma.systemEvent.count({
          where: {
            ...where,
            eventType: { in: ['AUTH_LOGIN_SUCCESS', 'AUTH_LOGIN_FAILED', 'ACCESS_DENIED'] },
          },
        }),
        this.prisma.systemEvent.count({
          where: { ...where, eventType: 'SEAT_OCCUPIED_NO_SESSION' },
        }),
      ]);

    const deniedRatio = totalAuth > 0 ? Number((deniedCount / totalAuth).toFixed(4)) : 0;

    // 2. Events By Hour (Asia/Ho_Chi_Minh local time)
    const hourMap: Record<number, { INFO: number; LOW: number; MEDIUM: number; HIGH: number; CRITICAL: number }> =
      {};
    for (let h = 0; h < 24; h++) {
      hourMap[h] = { INFO: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
    }

    // Query event counts by hour in VN time
    const rawHourly = await this.prisma.$queryRaw<{ hour: number; severity: string; count: bigint }[]>`
      SELECT 
        EXTRACT(HOUR FROM occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::int as hour,
        severity::text as severity,
        COUNT(*)::bigint as count
      FROM system_events
      WHERE occurred_at >= ${fromDt} AND occurred_at <= ${toDt}
      GROUP BY 1, 2
    `;

    for (const r of rawHourly) {
      const h = Number(r.hour);
      const s = r.severity as 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      if (hourMap[h] && hourMap[h][s] !== undefined) {
        hourMap[h][s] = Number(r.count);
      }
    }

    const eventsByHour = Object.entries(hourMap).map(([h, counts]) => ({
      hour: Number(h),
      ...counts,
    }));

    // 3. Login Failure Histogram
    const rawUserFails = await this.prisma.$queryRaw<{ user_key: string; count: bigint }[]>`
      SELECT 
        COALESCE(metadata->>'username', actor_id, 'anonymous') as user_key,
        COUNT(*)::bigint as count
      FROM system_events
      WHERE occurred_at >= ${fromDt} AND occurred_at <= ${toDt}
        AND event_type = 'AUTH_LOGIN_FAILED'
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

    // 4. Top Accounts (MANDATORY: ALWAYS MASK USERNAME)
    const rawTop = await this.prisma.$queryRaw<{ actor: string; count: bigint }[]>`
      SELECT 
        COALESCE(actor_id, metadata->>'username', 'anonymous') as actor,
        COUNT(*)::bigint as count
      FROM system_events
      WHERE occurred_at >= ${fromDt} AND occurred_at <= ${toDt}
        AND actor_id IS NOT NULL
      GROUP BY 1
      ORDER BY count DESC
      LIMIT 5
    `;

    const topAccounts = rawTop.map((r) => {
      const actor = r.actor;
      let masked = 'user_***';
      if (actor.length > 2) {
        masked = `${actor[0]}***${actor[actor.length - 1]}`;
      }
      return { masked, count: Number(r.count) };
    });

    // 5. Alert Resolution Times
    const resolvedAlerts = await this.prisma.securityAlert.findMany({
      where: {
        resolvedAt: { not: null },
        createdAt: { gte: fromDt, lte: toDt },
      },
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

    const alertResolution = { medianMinutes, p90Minutes };

    // 6. Check if simulated source included
    const simCount = await this.prisma.systemEvent.count({
      where: {
        occurredAt: { gte: fromDt, lte: toDt },
        source: 'SIMULATED',
      },
    });
    const isSimulatedIncluded = q.source === 'SIMULATED' || simCount > 0;

    return {
      kpis: {
        activeSessions,
        loginFailures,
        openAlerts,
        deniedRatio,
        seatMismatches,
      },
      eventsByHour,
      loginFailureHistogram,
      topAccounts,
      alertResolution,
      isSimulatedIncluded,
    };
  }
}
