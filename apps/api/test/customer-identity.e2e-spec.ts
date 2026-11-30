import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

// Synthetic identifiers for format tests; these do not represent real people.
const ID = '000009001234';
const OTHER_ID = '000009005678';
const PASSWORD = 'Welcome!23456';

describe('Customer CCCD and account issuance (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staff: Session;
  let customer: Session;
  let seq = 0;
  const http = () => request(app.getHttpServer());
  const create = (body: object) => withSession(http().post('/api/v1/customers'), staff).send(body);
  const update = (id: string, body: object) =>
    withSession(http().patch(`/api/v1/customers/${id}`), staff).send(body);
  const grant = (id: string, body: object) =>
    withSession(http().post(`/api/v1/customers/${id}/account`), staff).send(body);
  const guest = async (citizenId?: string) =>
    (await create({ displayName: `Khách CCCD ${++seq}`, ...(citizenId ? { citizenId } : {}) }).expect(201))
      .body;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  afterAll(async () => app.close());

  it('preserves all 12 digits including leading zeroes but masks normal API responses', async () => {
    const c = await guest(ID);
    expect(c.citizenIdMasked).toBe('••••••••1234');
    expect(c).not.toHaveProperty('citizenId');
    expect(await prisma.customer.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ citizenId: ID });
    const detail = await http().get(`/api/v1/customers/${c.id}`).set('Cookie', staff.cookies).expect(200);
    expect(JSON.stringify(detail.body)).not.toContain(ID);
    const identity = await http()
      .get(`/api/v1/customers/${c.id}/identity`)
      .set('Cookie', staff.cookies)
      .expect(200);
    expect(identity.body.citizenId).toBe(ID);
    expect(identity.headers['cache-control']).toBe('no-store');
    await http().get(`/api/v1/customers/${c.id}/identity`).set('Cookie', customer.cookies).expect(403);
    await http().get(`/api/v1/customers/${c.id}/identity`).expect(401);
  });

  it('requires CCCD for a new member account and rolls back on duplicate CCCD', async () => {
    const before = {
      customers: await prisma.customer.count(),
      users: await prisma.user.count(),
      wallets: await prisma.walletAccount.count(),
    };
    const missing = await create({
      displayName: 'Thiếu CCCD',
      account: { username: 'identity_missing', password: PASSWORD },
    }).expect(422);
    expect(missing.body.error.code).toBe('CITIZEN_ID_REQUIRED');
    const duplicate = await create({
      displayName: 'Trùng CCCD',
      citizenId: ID,
      account: { username: 'identity_duplicate', password: PASSWORD },
    }).expect(409);
    expect(duplicate.body.error.code).toBe('CITIZEN_ID_EXISTS');
    expect(JSON.stringify(duplicate.body)).not.toContain(ID);
    expect(await prisma.customer.count()).toBe(before.customers);
    expect(await prisma.user.count()).toBe(before.users);
    expect(await prisma.walletAccount.count()).toBe(before.wallets);
  });

  it.each(['12345678901', '1234567890123', '00000900123A', 123456789012, ''])(
    'rejects invalid CCCD %s',
    async (citizenId) => {
      await create({ displayName: 'Sai định dạng CCCD', citizenId }).expect(422);
    },
  );

  it('supports adding or clearing CCCD for a walk-in profile and does not expose it in audit', async () => {
    const c = await guest();
    expect(c.citizenIdMasked).toBeNull();
    const changed = await update(c.id, { citizenId: OTHER_ID }).expect(200);
    expect(changed.body).toMatchObject({
      id: c.id,
      walletId: c.walletId,
      walletBalanceVnd: 0,
      citizenIdMasked: '••••••••5678',
    });
    const audits = await prisma.auditLog.findMany({ where: { entityId: c.id } });
    expect(audits.some((a) => a.action === 'CUSTOMER_UPDATED')).toBe(true);
    expect(
      JSON.stringify(audits.map((a) => ({ before: a.beforeRedacted, after: a.afterRedacted }))),
    ).not.toContain(OTHER_ID);
    const events = await prisma.systemEvent.findMany({ where: { entityId: c.id } });
    expect(JSON.stringify(events.map((e) => e.metadata))).not.toContain(OTHER_ID);
    await update(c.id, { citizenId: ID }).expect(409);
    expect((await prisma.customer.findUniqueOrThrow({ where: { id: c.id } })).citizenId).toBe(OTHER_ID);
    const cleared = await update(c.id, { citizenId: null }).expect(200);
    expect(cleared.body.citizenIdMasked).toBeNull();
  });

  it('requires CCCD when granting a login for an existing profile and prevents removal afterward', async () => {
    const c = await guest();
    const missing = await grant(c.id, { username: 'identity_member', password: PASSWORD }).expect(422);
    expect(missing.body.error.code).toBe('CITIZEN_ID_REQUIRED');
    const before = await prisma.user.count();
    await grant(c.id, { username: 'identity_member', password: PASSWORD, citizenId: ID }).expect(409);
    expect(await prisma.user.count()).toBe(before);
    const issued = await grant(c.id, {
      username: 'identity_member',
      password: PASSWORD,
      citizenId: OTHER_ID,
    }).expect(201);
    expect(issued.body).toMatchObject({
      account: { username: 'identity_member' },
      citizenIdMasked: '••••••••5678',
    });
    await update(c.id, { citizenId: null }).expect(422);
    const login = await loginAs(app, 'identity_member', PASSWORD);
    const me = await http().get('/api/v1/me').set('Cookie', login.cookies).expect(200);
    expect(me.body.customer.id).toBe(c.id);
    expect(JSON.stringify(me.body)).not.toContain(OTHER_ID);
  });

  it('does not silently replace a saved CCCD while granting an account', async () => {
    const c = await guest('000009009999');
    const res = await grant(c.id, {
      username: 'identity_mismatch',
      password: PASSWORD,
      citizenId: '000009008888',
    }).expect(409);
    expect(res.body.error.code).toBe('CITIZEN_ID_MISMATCH');
    expect((await prisma.customer.findUniqueOrThrow({ where: { id: c.id } })).citizenId).toBe('000009009999');
    await grant(c.id, { username: 'identity_saved', password: PASSWORD }).expect(201);
  });
});
