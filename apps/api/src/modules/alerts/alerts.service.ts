import { Injectable } from '@nestjs/common';
import { AlertCategory, Prisma, Severity, SecurityAlert } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { redactText } from '../../common/util/redact-text';
import { redact } from '../../common/util/redact';
import { StreamService } from '../stream/stream.service';
export interface CreateAlert {
  alertKey: string;
  category: AlertCategory;
  type: string;
  severity: Severity;
  entityType: string;
  entityId: string;
  summary: string;
  evidence: object;
  anomalyId?: string;
}
@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stream: StreamService,
  ) {}
  async createIfAbsent(
    input: CreateAlert,
    tx?: Prisma.TransactionClient,
  ): Promise<{ alert: SecurityAlert; created: boolean }> {
    if (!tx) {
      const result = await this.prisma.$transaction((db) => this.createIfAbsent(input, db));
      if (result.created) this.stream.publish('alert.created', { id: result.alert.id });
      return result;
    }
    const inserted = await tx.securityAlert.createMany({
      data: [
        {
          ...input,
          summary: redactText(input.summary),
          id: randomUUID(),
          evidence: redact(input.evidence) as Prisma.InputJsonValue,
        },
      ],
      skipDuplicates: true,
    });
    const alert = await tx.securityAlert.findUniqueOrThrow({ where: { alertKey: input.alertKey } });
    if (inserted.count)
      await tx.alertStatusHistory.create({
        data: {
          alertId: alert.id,
          toStatus: 'OPEN',
          actorId: 'system',
          note: 'Cần kiểm tra, chưa kết luận nguyên nhân',
        },
      });
    return { alert, created: inserted.count === 1 };
  }
}
