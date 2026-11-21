import { Injectable } from '@nestjs/common';
import { ActorType, EventSource, Prisma, Severity, SystemEvent } from '@prisma/client';
import { eventTypes } from '@cyberguard/shared-contracts';
import { ClsService } from 'nestjs-cls';
import { ulid } from 'ulid';
import { redact } from '../../common/util/redact';
import { PrismaService } from '../../prisma/prisma.service';

export type EventType = keyof typeof eventTypes;
type Tx = Prisma.TransactionClient;

export interface RecordEventInput {
  eventType: EventType;
  severity?: Severity;
  source?: EventSource;
  actorId?: string | null;
  actorType?: ActorType;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: object;
  occurredAt?: Date;
  eventId?: string;
}

export interface ListEventsQuery {
  from?: Date;
  to?: Date;
  eventType?: string;
  severity?: Severity;
  source?: EventSource;
  limit?: number;
  cursor?: string;
}

interface Cursor {
  t: string;
  id: string;
}

const encodeCursor = (e: SystemEvent): string =>
  Buffer.from(JSON.stringify({ t: e.occurredAt.toISOString(), id: e.id.toString() })).toString('base64url');

function decodeCursor(raw: string): Cursor | null {
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Cursor;
    if (typeof c.t !== 'string' || !/^\d+$/.test(c.id) || Number.isNaN(Date.parse(c.t))) return null;
    return c;
  } catch {
    return null;
  }
}

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService,
  ) {}

  /** Ghi một system_event (append-only). Truyền tx để ghi cùng giao dịch nghiệp vụ. */
  async record(input: RecordEventInput, tx?: Tx): Promise<SystemEvent> {
    const def = eventTypes[input.eventType];
    if (!def) throw new Error(`Unknown event type: ${String(input.eventType)}`);
    const db = tx ?? this.prisma;
    const inContext = this.cls.isActive();
    return db.systemEvent.create({
      data: {
        eventId: input.eventId ?? `evt_${ulid()}`,
        eventType: input.eventType,
        severity: input.severity ?? (def.severity as Severity),
        source: input.source ?? 'API',
        actorId: input.actorId ?? null,
        actorType: input.actorType ?? (input.actorId ? 'USER' : 'SYSTEM'),
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        requestId: inContext ? (this.cls.getId() ?? null) : null,
        ip: inContext ? (this.cls.get<string>('ip') ?? null) : null,
        occurredAt: input.occurredAt ?? new Date(),
        metadata: (redact(input.metadata ?? {}) ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  /** Phân trang cursor tăng dần theo (occurred_at, id). */
  async list(q: ListEventsQuery): Promise<{ items: SystemEvent[]; nextCursor: string | null }> {
    const limit = Math.min(Math.max(q.limit ?? 20, 1), 500);
    const and: Prisma.SystemEventWhereInput[] = [];
    if (q.from) and.push({ occurredAt: { gte: q.from } });
    if (q.to) and.push({ occurredAt: { lte: q.to } });
    if (q.eventType) and.push({ eventType: q.eventType });
    if (q.severity) and.push({ severity: q.severity });
    if (q.source) and.push({ source: q.source });
    if (q.cursor) {
      const c = decodeCursor(q.cursor);
      if (c) {
        const t = new Date(c.t);
        and.push({ OR: [{ occurredAt: { gt: t } }, { occurredAt: t, id: { gt: BigInt(c.id) } }] });
      }
    }
    const rows = await this.prisma.systemEvent.findMany({
      where: { AND: and },
      orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? encodeCursor(items[items.length - 1]) : null };
  }
}
