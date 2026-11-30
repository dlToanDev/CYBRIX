import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { UserActor } from '../../common/actor';
import { Clock } from '../../common/clock';
import { Errors } from '../../common/errors';
import { ENV, Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PricingService } from '../pricing/pricing.service';
import { computeActiveSeconds, calculateFee } from '../billing/billing';
import { SettlementService } from '../sessions/settlement.service';
import { StreamService } from '../stream/stream.service';
import { ChatBus } from './chat-bus.service';

export const CLIENT_STALE_MS = 45_000;
const includeConnection = { authSession: { include: { user: { include: { role: true } } } } } as const;
export type Presence = Prisma.ClientConnectionGetPayload<{ include: typeof includeConnection }>;

@Injectable()
export class ClientService {
  constructor(
    private readonly db: PrismaService,
    private readonly pricing: PricingService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    private readonly stream: StreamService,
    private readonly bus: ChatBus,
    private readonly settlement: SettlementService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  assertCustomer(actor: UserActor) {
    if (actor.role !== 'CUSTOMER') throw Errors.forbidden('Chỉ tài khoản khách được đăng nhập máy khách');
  }

  online(c: Presence | null | undefined): boolean {
    if (!c || c.disconnectedAt) return false;
    const now = this.clock.now().getTime();
    const a = c.authSession;
    return (
      !!a &&
      c.lastSeenAt.getTime() > now - CLIENT_STALE_MS &&
      !a.revokedAt &&
      a.expiresAt.getTime() > now &&
      a.lastSeenAt.getTime() > now - this.env.SESSION_IDLE_MINUTES * 60_000 &&
      a.user.status === 'ACTIVE' &&
      a.user.role.code === 'CUSTOMER'
    );
  }

  onlineWhere(): Prisma.ClientConnectionWhereInput {
    const now = this.clock.now();
    return {
      disconnectedAt: null,
      lastSeenAt: { gt: new Date(now.getTime() - CLIENT_STALE_MS) },
      authSession: {
        revokedAt: null,
        expiresAt: { gt: now },
        lastSeenAt: { gt: new Date(now.getTime() - this.env.SESSION_IDLE_MINUTES * 60_000) },
        user: { status: 'ACTIVE', role: { code: 'CUSTOMER' } },
      },
    };
  }

  async stations(actor: UserActor) {
    this.assertCustomer(actor);
    const rows = await this.db.station.findMany({
      orderBy: [{ zoneId: 'asc' }, { position: 'asc' }, { code: 'asc' }],
      include: {
        zone: true,
        sessions: {
          where: { status: { in: ['ACTIVE', 'PAUSED'] } },
          select: { customer: { select: { userId: true } } },
        },
      },
    });
    return rows.map((s) => ({
      code: s.code,
      name: s.name,
      zoneName: s.zone.name,
      available:
        s.maintenanceStatus === 'NORMAL' &&
        (!s.sessions.length || s.sessions[0].customer?.userId === actor.id),
      maintenance: s.maintenanceStatus === 'MAINTENANCE',
    }));
  }

  /** Public room preview: machine availability and geometry only, never customer/session details. */
  async room(actor?: UserActor) {
    if (actor) this.assertCustomer(actor);
    const zones = await this.db.zone.findMany({
      orderBy: { code: 'asc' },
      select: {
        code: true,
        name: true,
        floorLayout: true,
        stations: {
          orderBy: [{ position: 'asc' }, { code: 'asc' }],
          select: {
            id: true,
            code: true,
            name: true,
            maintenanceStatus: true,
            sessions: {
              where: { status: { in: ['ACTIVE', 'PAUSED'] } },
              select: { customer: { select: { userId: true } } },
              take: 1,
            },
          },
        },
      },
    });
    return {
      generatedAt: this.clock.now().toISOString(),
      zones: zones.map((zone) => {
        const layout = zone.floorLayout as {
          columns?: number;
          rows?: number;
          placements?: { stationId: string; row: number; column: number }[];
        } | null;
        const columns = Math.min(20, Math.max(1, Number.isInteger(layout?.columns) ? layout!.columns! : 6));
        const rows = Math.max(
          1,
          Number.isInteger(layout?.rows) ? layout!.rows! : 3,
          Math.ceil(zone.stations.length / columns),
        );
        const positions = new Map<string, { row: number; column: number }>();
        const cells = new Set<number>();
        const members = new Set(zone.stations.map((s) => s.id));
        for (const p of Array.isArray(layout?.placements) ? layout.placements : []) {
          if (
            !members.has(p.stationId) ||
            positions.has(p.stationId) ||
            !Number.isInteger(p.row) ||
            !Number.isInteger(p.column) ||
            p.row < 0 ||
            p.column < 0 ||
            p.row >= rows ||
            p.column >= columns ||
            cells.has(p.row * columns + p.column)
          )
            continue;
          positions.set(p.stationId, { row: p.row, column: p.column });
          cells.add(p.row * columns + p.column);
        }
        let next = 0;
        for (const s of zone.stations) {
          if (positions.has(s.id)) continue;
          while (cells.has(next)) next++;
          positions.set(s.id, { row: Math.floor(next / columns), column: next % columns });
          cells.add(next++);
        }
        return {
          code: zone.code,
          name: zone.name,
          columns,
          rows,
          stations: zone.stations.map((s) => ({
            code: s.code,
            name: s.name,
            ...positions.get(s.id)!,
            available:
              s.maintenanceStatus === 'NORMAL' &&
              (s.sessions.length === 0 || (!!actor && s.sessions[0].customer?.userId === actor.id)),
            maintenance: s.maintenanceStatus === 'MAINTENANCE',
          })),
        };
      }),
    };
  }

  async connect(actor: UserActor, stationCode: string) {
    this.assertCustomer(actor);
    const sessionId = await this.db.$transaction(async (tx) => {
      // Customer lock serializes this customer's attempts across different stations.
      const customer = await tx.customer.findUnique({ where: { userId: actor.id } });
      if (!customer) throw Errors.notFound('Tài khoản chưa có hồ sơ khách hàng');
      await tx.$queryRaw`SELECT id FROM customers WHERE id = ${customer.id}::uuid FOR UPDATE`;
      const auth = await tx.authSession.findUnique({
        where: { id: actor.sessionId },
        include: { user: { include: { role: true } } },
      });
      if (
        !auth ||
        auth.revokedAt ||
        auth.expiresAt <= this.clock.now() ||
        auth.userId !== actor.id ||
        auth.user.status !== 'ACTIVE' ||
        auth.user.role.code !== 'CUSTOMER'
      )
        throw Errors.unauthenticated();
      const st = await tx.station.findUnique({ where: { code: stationCode } });
      if (!st) throw Errors.notFound('Không tìm thấy máy');
      await tx.$queryRaw`SELECT id FROM stations WHERE id = ${st.id}::uuid FOR UPDATE`;
      const station = await tx.station.findUniqueOrThrow({ where: { id: st.id } });
      if (station.maintenanceStatus !== 'NORMAL')
        throw Errors.conflict('STATION_IN_MAINTENANCE', 'Máy đang bảo trì');
      const other = await tx.gamingSession.findFirst({
        where: { customerId: customer.id, stationId: { not: st.id }, status: { in: ['ACTIVE', 'PAUSED'] } },
      });
      if (other) throw Errors.conflict('CUSTOMER_ALREADY_PLAYING', 'Tài khoản đang có phiên chơi ở máy khác');
      let session = await tx.gamingSession.findFirst({
        where: { stationId: st.id, status: { in: ['ACTIVE', 'PAUSED'] } },
      });
      if (session && session.customerId !== customer.id)
        throw Errors.conflict('STATION_BUSY', 'Máy đang được khách khác sử dụng');
      const now = this.clock.now();
      if (!session) {
        const wallet = await tx.walletAccount.findUnique({ where: { customerId: customer.id } });
        if (!wallet || wallet.balanceVnd <= 0n)
          throw Errors.conflict('WALLET_EMPTY', 'Cần nạp tiền tại quầy trước khi mở phiên');
        const rate = await this.pricing.getEffectiveRate(st.zoneId, now, tx);
        session = await tx.gamingSession.create({
          data: {
            stationId: st.id,
            customerId: customer.id,
            status: 'ACTIVE',
            startedAt: now,
            priceSnapshotVnd: rate.pricePerHourVnd,
            pricingRuleId: rate.ruleId,
            openedBy: actor.id,
          },
        });
        await this.audit.log(
          {
            actorId: actor.id,
            action: 'SESSION_STARTED',
            entityType: 'gaming_session',
            entityId: session.id,
            after: { stationId: st.id, customerId: customer.id, source: 'BROWSER_CLIENT_SIMULATION' },
          },
          tx,
        );
      }
      await tx.$queryRaw`SELECT id FROM gaming_sessions WHERE id = ${session.id}::uuid FOR UPDATE`;
      const locked = await tx.gamingSession.findUniqueOrThrow({ where: { id: session.id } });
      if (locked.status !== 'ACTIVE')
        throw Errors.conflict('SESSION_NOT_ACTIVE', 'Phiên không đang hoạt động');
      const current = await tx.clientConnection.findUnique({
        where: { sessionId: session.id },
        include: includeConnection,
      });
      if (current && current.authSessionId !== actor.sessionId && this.online(current))
        throw Errors.conflict(
          'CLIENT_ALREADY_CONNECTED',
          'Tài khoản đã đăng nhập máy này ở trình duyệt khác',
        );
      const previous = await tx.clientConnection.findUnique({
        where: { authSessionId: actor.sessionId },
        include: { session: true },
      });
      if (previous && previous.sessionId !== session.id) {
        if (['ACTIVE', 'PAUSED'].includes(previous.session.status))
          throw Errors.conflict('CLIENT_ALREADY_CONNECTED', 'Cần kết thúc phiên trước ở máy khách');
        await tx.clientConnection.update({
          where: { id: previous.id },
          data: { authSessionId: null, disconnectedAt: now },
        });
      }
      await tx.clientConnection.upsert({
        where: { sessionId: session.id },
        create: { sessionId: session.id, authSessionId: actor.sessionId, lastSeenAt: now },
        update: { authSessionId: actor.sessionId, lastSeenAt: now, disconnectedAt: null },
      });
      if (!current)
        await tx.gamingSession.update({ where: { id: session.id }, data: { chatActivityAt: now } });
      if (!current || current.disconnectedAt || current.authSessionId !== actor.sessionId)
        await this.audit.log(
          {
            actorId: actor.id,
            action: 'CLIENT_CONNECTED',
            entityType: 'gaming_session',
            entityId: session.id,
            after: { stationCode, source: 'BROWSER_CLIENT_SIMULATION' },
          },
          tx,
        );
      return session.id;
    });
    this.bus.publish(sessionId);
    this.stream.publish('station.updated', { sessionId });
    return this.current(actor);
  }

  async current(actor: UserActor) {
    this.assertCustomer(actor);
    const c = await this.db.clientConnection.findUnique({
      where: { authSessionId: actor.sessionId },
      include: {
        ...includeConnection,
        session: { include: { station: true, customer: { include: { wallet: true } } } },
      },
    });
    if (!c) return null;
    const s = c.session;
    const seconds =
      s.activeSeconds ??
      computeActiveSeconds(s.startedAt, s.endedAt ?? this.clock.now(), s.totalPausedSeconds, s.pausedAt);
    return {
      sessionId: s.id,
      stationCode: s.station.code,
      customerName: s.customer?.displayName ?? actor.username,
      status: s.status,
      attached: !c.disconnectedAt,
      online: s.status === 'ACTIVE' && this.online(c),
      startedAt: s.startedAt,
      activeSeconds: seconds,
      estimatedAmountVnd:
        s.totalAmountVnd === null ? calculateFee(seconds, s.priceSnapshotVnd) : Number(s.totalAmountVnd),
      pricePerHourVnd: s.priceSnapshotVnd,
      walletBalanceVnd: Number(s.customer?.wallet?.balanceVnd ?? 0n),
      source: 'BROWSER_CLIENT_SIMULATION',
    };
  }

  async heartbeat(actor: UserActor) {
    this.assertCustomer(actor);
    const c = await this.db.clientConnection.findUnique({
      where: { authSessionId: actor.sessionId },
      include: { session: true },
    });
    if (!c || c.disconnectedAt || c.session.status !== 'ACTIVE')
      throw Errors.conflict('CLIENT_NOT_CONNECTED', 'Máy khách không còn kết nối với phiên đang chơi');
    await this.db.clientConnection.update({ where: { id: c.id }, data: { lastSeenAt: this.clock.now() } });
    this.bus.publish(c.sessionId);
    return this.current(actor);
  }

  async disconnect(actor: UserActor) {
    this.assertCustomer(actor);
    const c = await this.db.clientConnection.findUnique({
      where: { authSessionId: actor.sessionId },
      include: { session: { select: { status: true } } },
    });
    if (c && !c.disconnectedAt) {
      await this.db.$transaction(async (tx) => {
        await tx.clientConnection.update({ where: { id: c.id }, data: { disconnectedAt: this.clock.now() } });
        await this.audit.log(
          {
            actorId: actor.id,
            action: 'CLIENT_DISCONNECTED',
            entityType: 'gaming_session',
            entityId: c.sessionId,
            after: { source: 'BROWSER_CLIENT_SIMULATION' },
          },
          tx,
        );
      });
      this.bus.publish(c.sessionId);
    }
    return {
      disconnected: true,
      gamingSessionContinues: !!c && ['ACTIVE', 'PAUSED'].includes(c.session.status),
    };
  }

  async end(actor: UserActor, key: string | undefined) {
    this.assertCustomer(actor);
    const c = await this.db.clientConnection.findUnique({
      where: { authSessionId: actor.sessionId },
      include: { session: { include: { customer: true } } },
    });
    if (!c || c.session.customer?.userId !== actor.id)
      throw Errors.notFound('Không tìm thấy phiên máy của bạn');
    const result = await this.settlement.end(actor.id, c.sessionId, key, { paymentMethod: 'WALLET' });
    await this.disconnect(actor);
    return result;
  }
}
