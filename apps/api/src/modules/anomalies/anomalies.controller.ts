import { Body, Controller, Headers, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import Ajv from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { Severity } from '@prisma/client';
import schema from '@cyberguard/shared-contracts/schemas/anomaly-result.schema.json';
import { RequireScopes } from '../../common/decorators/require.decorator';
import { redactText } from '../../common/util/redact-text';
import { Errors } from '../../common/errors';
import { sha256 } from '../../common/crypto';
import { IdempotencyService } from '../../common/util/idempotency';
import { sendIdempotent } from '../../common/util/idempotent-response';
import { AlertsService } from '../alerts/alerts.service';
import { StreamService } from '../stream/stream.service';
interface Candidate {
  rule_id: string;
  rule_version: string;
  group_key: string;
  window_start: string;
  window_end: string;
  source_event_ids: string[];
  score?: number | null;
  severity: Severity;
  summary: string;
  producer: 'ANALYTICS' | 'WORKER';
}
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
const validate = ajv.compile<Candidate>(schema);
@Controller('internal/anomalies')
export class AnomaliesController {
  constructor(
    private readonly idem: IdempotencyService,
    private readonly alerts: AlertsService,
    private readonly stream: StreamService,
  ) {}
  @Post()
  @RequireScopes('anomaly:write')
  async create(
    @Body() candidate: unknown,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!validate(candidate) || new Date(candidate.window_start) > new Date(candidate.window_end))
      throw Errors.unprocessable('VALIDATION_FAILED', 'Kết quả phân tích không hợp lệ');
    let createdAlertId: string | undefined;
    const result = await this.idem.withIdempotency('anomaly', key, candidate, async (tx) => {
      const candidateKey = sha256(`${candidate.rule_id}\0${candidate.group_key}\0${candidate.window_start}`);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`anomaly:${candidateKey}`}))`;
      const anomaly = await tx.anomalyResult.upsert({
        where: { candidateKey },
        update: {},
        create: {
          candidateKey,
          ruleId: candidate.rule_id,
          ruleVersion: candidate.rule_version,
          groupKey: candidate.group_key,
          windowStart: new Date(candidate.window_start),
          windowEnd: new Date(candidate.window_end),
          sourceEventIds: candidate.source_event_ids,
          score: candidate.score,
          severity: candidate.severity,
          summary: redactText(candidate.summary),
          producer: candidate.producer,
        },
      });
      const targetEids = (candidate.source_event_ids || []).slice(0, 50);
      const matchedEvents = targetEids.length > 0
        ? await tx.systemEvent.findMany({
            where: { eventId: { in: targetEids } },
            take: 50,
          })
        : [];
      const matchedMap = new Set(matchedEvents.map((e) => e.eventId));
      const missingEventIds = targetEids.filter((eid) => !matchedMap.has(eid));

      const { alert, created } = await this.alerts.createIfAbsent(
        {
          alertKey: `anomaly:${anomaly.id}`,
          category: candidate.rule_id === 'seat_session_mismatch' ? 'OPERATIONAL' : 'SECURITY',
          type: candidate.rule_id,
          severity: candidate.severity,
          entityType: 'anomaly',
          entityId: anomaly.id,
          summary: redactText(candidate.summary),
          evidence: {
            sourceEventIds: candidate.source_event_ids,
            ruleVersion: candidate.rule_version,
            producer: candidate.producer,
            events: matchedEvents,
            missingEventIds,
          },
          anomalyId: anomaly.id,
        },
        tx,
      );
      if (created) createdAlertId = alert.id;
      return { status: 201, body: { id: anomaly.id, alertId: alert.id } };
    });
    if (!result.replayed && createdAlertId) this.stream.publish('alert.created', { id: createdAlertId });
    return sendIdempotent(res, result);
  }
}
