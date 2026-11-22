import { INestApplication } from '@nestjs/common';
import { CLS_ID, ClsService } from 'nestjs-cls';
import { AuditService } from '../src/modules/audit/audit.service';
import { EventsService } from '../src/modules/events/events.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';

describe('Events & Audit services (e2e)', () => {
  let app: INestApplication;
  let events: EventsService;
  let audit: AuditService;
  let prisma: PrismaService;
  let cls: ClsService;

  beforeAll(async () => {
    app = await createTestApp();
    events = app.get(EventsService);
    audit = app.get(AuditService);
    prisma = app.get(PrismaService);
    cls = app.get(ClsService);
  });
  afterAll(async () => app.close());

  it('record() gán eventId evt_, severity mặc định từ event-types.json, metadata đã redact', async () => {
    const e = await events.record({ eventType: 'AUTH_LOGIN_FAILED', metadata: { username: 'a', password: 'p' } });
    expect(e.eventId).toMatch(/^evt_[0-9A-Z]{26}$/);
    expect(e.severity).toBe('LOW');
    expect(e.metadata).toEqual({ username: 'a', password: '[REDACTED]' });
  });

  it('record() lấy requestId từ CLS context', async () => {
    const e = await cls.run(async () => {
      cls.set(CLS_ID, 'req_from_cls');
      return events.record({ eventType: 'AUTH_LOGOUT' });
    });
    expect(e.requestId).toBe('req_from_cls');
  });

  it('record() từ chối event_type không có trong event-types.json', async () => {
    await expect(events.record({ eventType: 'NOT_A_TYPE' as never })).rejects.toThrow(/Unknown event type/);
  });

  it('record() trong tx bị rollback thì không còn event', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await events.record({ eventType: 'SESSION_STARTED', eventId: 'evt_rollback_case' }, tx);
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect(await prisma.systemEvent.count({ where: { eventId: 'evt_rollback_case' } })).toBe(0);
  });

  it('AuditService.log ghi audit_logs (before/after redacted) và phát system_event cùng action', async () => {
    await audit.log({
      actorId: 'u1', action: 'ROLE_CHANGED', entityType: 'user', entityId: 'u2',
      before: { role: 'ADMIN', passwordHash: 'h' }, after: { role: 'STAFF' },
    });
    const row = await prisma.auditLog.findFirstOrThrow({ where: { entityId: 'u2', action: 'ROLE_CHANGED' } });
    expect(row.beforeRedacted).toEqual({ role: 'ADMIN', passwordHash: '[REDACTED]' });
    const ev = await prisma.systemEvent.findFirstOrThrow({ where: { eventType: 'ROLE_CHANGED', entityId: 'u2' } });
    expect(ev.actorId).toBe('u1');
  });

  it('list() phân trang cursor: 45 event, limit 20 → 3 trang, không trùng, không sót', async () => {
    const base = Date.parse('2030-01-01T00:00:00Z');
    for (let i = 0; i < 45; i++) {
      await events.record({ eventType: 'SCRIPT_COMPLETED', occurredAt: new Date(base + Math.floor(i / 3) * 1000) });
    }
    const seen: string[] = [];
    let cursor: string | undefined;
    let pages = 0;
    do {
      const page = await events.list({ eventType: 'SCRIPT_COMPLETED', from: new Date(base), to: new Date(base + 14000), limit: 20, cursor });
      seen.push(...page.items.map((e) => e.eventId));
      cursor = page.nextCursor ?? undefined;
      pages++;
    } while (cursor);
    expect(pages).toBe(3);
    expect(seen).toHaveLength(45);
    expect(new Set(seen).size).toBe(45);
  });

  it('list() lọc theo khoảng thời gian from/to', async () => {
    const page = await events.list({
      eventType: 'SCRIPT_COMPLETED', from: new Date('2030-01-01T00:00:05Z'), to: new Date('2030-01-01T00:00:09Z'), limit: 100,
    });
    expect(page.items).toHaveLength(15);
  });
});
