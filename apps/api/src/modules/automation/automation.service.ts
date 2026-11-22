import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Errors } from '../../common/errors';
import { redact } from '../../common/util/redact';
import { redactText } from '../../common/util/redact-text';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsService } from '../events/events.service';
import { RecordRunDto, ListRunsDto } from './automation.dto';
@Injectable()
export class AutomationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}
  async record(actorId: string, dto: RecordRunDto) {
    const startedAt = new Date(dto.startedAt);
    const finishedAt = dto.status === 'RUNNING' ? null : new Date(dto.finishedAt ?? Date.now());
    if ((dto.status === 'RUNNING' && dto.finishedAt) || (finishedAt && finishedAt < startedAt))
      throw Errors.unprocessable('VALIDATION_FAILED', 'Thời gian tác vụ không hợp lệ');
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`run:${dto.runKey}`}))`;
      const before = await tx.scriptRun.findUnique({ where: { runKey: dto.runKey } });
      if (
        before &&
        (before.scriptName !== dto.scriptName || before.startedAt.getTime() !== startedAt.getTime())
      )
        throw Errors.unprocessable('RUN_KEY_REUSED', 'Mã chạy đã được dùng cho tác vụ khác');
      if (before && (before.status !== 'RUNNING' || dto.status === 'RUNNING')) return before;
      const data = {
        scriptName: dto.scriptName,
        runKey: dto.runKey,
        startedAt,
        finishedAt,
        status: dto.status,
        processedCount: dto.processedCount ?? 0,
        failedCount: dto.failedCount ?? 0,
        errorSummary: dto.errorSummary ? redactText(dto.errorSummary) : null,
        host: dto.host,
        metadata: redact(dto.metadata ?? {}) as Prisma.InputJsonValue,
      };
      const run = await tx.scriptRun.upsert({ where: { runKey: dto.runKey }, create: data, update: data });
      if (dto.status !== 'SKIPPED')
        await this.events.record(
          {
            eventType:
              dto.status === 'RUNNING'
                ? 'SCRIPT_STARTED'
                : dto.status === 'SUCCEEDED'
                  ? 'SCRIPT_COMPLETED'
                  : 'SCRIPT_FAILED',
            source: 'WORKER',
            actorId,
            actorType: 'SERVICE',
            entityType: 'script-run',
            entityId: run.id,
            metadata: {
              scriptName: run.scriptName,
              runKey: run.runKey,
              processedCount: run.processedCount,
              failedCount: run.failedCount,
              errorSummary: run.errorSummary,
            },
          },
          tx,
        );
      if (dto.metadata?.eventType === 'SERVICE_UNHEALTHY' || dto.metadata?.serviceUnhealthy === true)
        await this.events.record(
          {
            eventType: 'SERVICE_UNHEALTHY',
            source: 'WORKER',
            actorId,
            actorType: 'SERVICE',
            entityType: 'script-run',
            entityId: run.id,
            metadata: redact(dto.metadata) as object,
          },
          tx,
        );
      return run;
    });
  }
  async list(q: ListRunsDto) {
    const page = q.page ?? 1,
      limit = q.limit ?? 20;
    const where = { scriptName: q.scriptName, status: q.status };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.scriptRun.findMany({
        where,
        orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: (page - 1) * limit,
      }),
      this.prisma.scriptRun.count({ where }),
    ]);
    return { items, total, page };
  }
}
