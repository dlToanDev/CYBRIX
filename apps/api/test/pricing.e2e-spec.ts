import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PricingService } from '../src/modules/pricing/pricing.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freshZone } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('Pricing (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let pricing: PricingService;
  let admin: Session;
  let staff: Session;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    pricing = app.get(PricingService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
  });
  afterAll(async () => app.close());

  it('TC-06 / SEC-01: Staff POST /pricing-rules → 403, có ACCESS_DENIED, DB không đổi', async () => {
    const { zone } = await freshZone(prisma);
    const before = await prisma.pricingRule.count();
    const res = await withSession(http().post('/api/v1/pricing-rules'), staff)
      .send({ zoneId: zone.id, pricePerHourVnd: 1, startsAt: new Date(Date.now() + 60_000).toISOString() })
      .expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await prisma.pricingRule.count()).toBe(before);
    const ev = await prisma.systemEvent.findFirstOrThrow({ where: { eventType: 'ACCESS_DENIED' }, orderBy: { id: 'desc' } });
    expect(ev.metadata).toMatchObject({ method: 'POST', path: '/api/v1/pricing-rules', required: ['pricing.manage'] });
  });

  it('Staff xem được GET /pricing-rules?zoneId', async () => {
    const std = await prisma.zone.findUniqueOrThrow({ where: { code: 'STD' } });
    const res = await http().get(`/api/v1/pricing-rules?zoneId=${std.id}`).set('Cookie', staff.cookies).expect(200);
    expect(res.body[0]).toMatchObject({ zoneId: std.id, pricePerHourVnd: 10_000, endsAt: null });
  });

  it.each([
    ['10000.5', 10000.5],
    ['chuỗi "10000"', '10000'],
    ['0', 0],
    ['âm', -1],
    ['> 1.000.000', 1_000_001],
  ])('pricePerHourVnd %s → 422', async (_label, price) => {
    const { zone } = await freshZone(prisma);
    await withSession(http().post('/api/v1/pricing-rules'), admin)
      .send({ zoneId: zone.id, pricePerHourVnd: price, startsAt: new Date(Date.now() + 60_000).toISOString() })
      .expect(422);
  });

  it('zone không tồn tại → 404; startsAt sai định dạng → 422', async () => {
    await withSession(http().post('/api/v1/pricing-rules'), admin)
      .send({ zoneId: '00000000-0000-4000-8000-000000000000', pricePerHourVnd: 1000, startsAt: new Date().toISOString() })
      .expect(404);
    const { zone } = await freshZone(prisma);
    await withSession(http().post('/api/v1/pricing-rules'), admin).send({ zoneId: zone.id, pricePerHourVnd: 1000, startsAt: 'hôm qua' }).expect(422);
  });

  it('đổi giá: rule cũ tự đóng tại startsAt; getEffectiveRate đúng trước/sau; PRICE_CHANGED + audit before/after', async () => {
    const { zone } = await freshZone(prisma, 10_000);
    const old = await prisma.pricingRule.findFirstOrThrow({ where: { zoneId: zone.id } });
    const switchAt = new Date('2026-12-01T00:00:00Z');
    const res = await withSession(http().post('/api/v1/pricing-rules'), admin)
      .send({ zoneId: zone.id, pricePerHourVnd: 12_000, startsAt: switchAt.toISOString() })
      .expect(201);
    expect(res.body).toMatchObject({ pricePerHourVnd: 12_000, startsAt: switchAt.toISOString(), endsAt: null });
    expect((await prisma.pricingRule.findUniqueOrThrow({ where: { id: old.id } })).endsAt?.toISOString()).toBe(switchAt.toISOString());

    expect(await pricing.getEffectiveRate(zone.id, new Date(switchAt.getTime() - 1))).toEqual({ ruleId: old.id, pricePerHourVnd: 10_000 });
    expect(await pricing.getEffectiveRate(zone.id, switchAt)).toEqual({ ruleId: res.body.id, pricePerHourVnd: 12_000 });

    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'PRICE_CHANGED', entityId: res.body.id } });
    expect(log.beforeRedacted).toMatchObject({ ruleId: old.id, pricePerHourVnd: 10_000, endsAt: null });
    expect(log.afterRedacted).toMatchObject({ pricePerHourVnd: 12_000, previousRuleEndsAt: switchAt.toISOString() });
    expect(await prisma.systemEvent.count({ where: { eventType: 'PRICE_CHANGED', entityId: res.body.id } })).toBe(1);
  });

  it('rule mới bắt đầu trước/trùng rule đang mở → 409 PRICING_OVERLAP, không đổi gì', async () => {
    const { zone } = await freshZone(prisma, 10_000); // rule mở từ 2026-01-01
    const res = await withSession(http().post('/api/v1/pricing-rules'), admin)
      .send({ zoneId: zone.id, pricePerHourVnd: 9_000, startsAt: '2025-06-01T00:00:00Z' })
      .expect(409);
    expect(res.body.error.code).toBe('PRICING_OVERLAP');
    expect(await prisma.pricingRule.count({ where: { zoneId: zone.id } })).toBe(1);
    expect((await prisma.pricingRule.findFirstOrThrow({ where: { zoneId: zone.id } })).endsAt).toBeNull();
  });

  it('getEffectiveRate: zone không có giá → PRICING_NOT_FOUND', async () => {
    const z = await prisma.zone.create({ data: { code: `NP${Date.now() % 100000}`, name: 'Không giá' } });
    await expect(pricing.getEffectiveRate(z.id, new Date())).rejects.toMatchObject({ code: 'PRICING_NOT_FOUND' });
  });
});
