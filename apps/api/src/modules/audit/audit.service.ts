import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ClsService } from 'nestjs-cls';
import { redact } from '../../common/util/redact';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsService, EventType } from '../events/events.service';

export interface AuditInput {
  actorId: string;
  action: EventType;
  entityType: string;
  entityId: string;
  before?: object;
  after?: object;
  metadata?: object;
}

@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly cls: ClsService,
  ) {}

  /** Ghi audit_logs (before/after đã redact) và phát system_event cùng action, cùng tx. */
  async log(input: AuditInput, tx?: Prisma.TransactionClient): Promise<void> {
    const db = tx ?? this.prisma;
    const now = new Date();
    await db.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        beforeRedacted: input.before ? (redact(input.before) as Prisma.InputJsonValue) : Prisma.JsonNull,
        afterRedacted: input.after ? (redact(input.after) as Prisma.InputJsonValue) : Prisma.JsonNull,
        requestId: this.cls.isActive() ? (this.cls.getId() ?? null) : null,
        occurredAt: now,
      },
    });
    await this.events.record(
      {
        eventType: input.action,
        actorId: input.actorId,
        entityType: input.entityType,
        entityId: input.entityId,
        occurredAt: now,
        metadata: input.metadata ?? { before: input.before ?? null, after: input.after ?? null },
      },
      tx,
    );
  }
}
