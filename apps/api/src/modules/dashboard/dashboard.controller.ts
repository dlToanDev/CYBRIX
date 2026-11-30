import { Controller, Get, Inject } from '@nestjs/common';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { ENV, Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Doanh thu hôm nay theo APP_TIMEZONE: tiền giờ đã xác nhận và đơn món đã thu tiền. */
  @Get('summary')
  @RequirePermissions('sessions.read')
  async summary() {
    const tz = this.env.APP_TIMEZONE;
    const [r] = await this.prisma.$queryRaw<
      { stations_total: bigint; sessions_active: bigint; sessions_paused: bigint; stations_maintenance: bigint; revenue_today: bigint | null; service_revenue_today: bigint; open_alerts: bigint }[]
    >`
      SELECT (SELECT count(*) FROM stations) AS stations_total,
             (SELECT count(*) FROM gaming_sessions WHERE status = 'ACTIVE') AS sessions_active,
             (SELECT count(*) FROM gaming_sessions WHERE status = 'PAUSED') AS sessions_paused,
             (SELECT count(*) FROM stations WHERE maintenance_status = 'MAINTENANCE') AS stations_maintenance,
             (SELECT count(*) FROM security_alerts WHERE status IN ('OPEN', 'INVESTIGATING')) AS open_alerts,
             (SELECT coalesce(sum(amount_vnd), 0) FROM payments
               WHERE status = 'CONFIRMED'
                 AND confirmed_at >= (date_trunc('day', now() AT TIME ZONE ${tz}) AT TIME ZONE ${tz})) AS revenue_today,
             (SELECT coalesce(sum(total_vnd), 0) FROM service_orders
               WHERE status = 'SERVED'
                 AND paid_at >= (date_trunc('day', now() AT TIME ZONE ${tz}) AT TIME ZONE ${tz})) AS service_revenue_today`;
    return {
      stationsTotal: Number(r.stations_total),
      sessionsActive: Number(r.sessions_active),
      sessionsPaused: Number(r.sessions_paused),
      stationsMaintenance: Number(r.stations_maintenance),
      revenueTodayVnd: Number(r.revenue_today ?? 0) + Number(r.service_revenue_today),
      serviceRevenueTodayVnd: Number(r.service_revenue_today),
      openAlerts: Number(r.open_alerts),
      isDemoData: true,
      timezone: tz,
    };
  }
}
