import { Prisma } from '@prisma/client';

export const SESSION_INCLUDE = { station: { select: { id: true, code: true, zoneId: true } }, customer: { select: { id: true, displayName: true } } } satisfies Prisma.GamingSessionInclude;
export type SessionRow = Prisma.GamingSessionGetPayload<{ include: typeof SESSION_INCLUDE }>;

export const toSessionDto = (s: SessionRow) => ({
  id: s.id,
  stationId: s.stationId,
  station: { id: s.station.id, code: s.station.code },
  customerId: s.customerId,
  customerName: s.customer?.displayName ?? null,
  status: s.status,
  startedAt: s.startedAt.toISOString(),
  endedAt: s.endedAt?.toISOString() ?? null,
  pausedAt: s.pausedAt?.toISOString() ?? null,
  totalPausedSeconds: s.totalPausedSeconds,
  priceSnapshotVnd: s.priceSnapshotVnd,
  pricingRuleId: s.pricingRuleId,
  activeSeconds: s.activeSeconds,
  totalAmountVnd: s.totalAmountVnd === null ? null : Number(s.totalAmountVnd),
  paymentStatus: s.paymentStatus,
  openedBy: s.openedBy,
  closedBy: s.closedBy,
});
export type SessionDto = ReturnType<typeof toSessionDto>;
