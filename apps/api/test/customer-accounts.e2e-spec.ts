import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PasswordService } from '../src/modules/auth/password.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

const PASSWORD = 'Welcome!23456';

describe('Staff and admin issue customer accounts (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Session;
  let staff: Session;
  let customer: Session;
  let seq = 0;
  const http = () => request(app.getHttpServer());
  const create = (body: object, actor = staff) =>
    withSession(http().post('/api/v1/customers'), actor).send(body);
  const grant = (id: string, body: object, actor = staff) =>
    withSession(http().post(`/api/v1/customers/${id}/account`), actor).send(body);
  const guest = async () => {
    seq++;
    return (
      await create({
        displayName: `Khách cấp tài khoản ${seq}`,
        citizenId: `000002${String(seq).padStart(6, '0')}`,
      }).expect(201)
    ).body;
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  afterAll(async () => app.close());

  it.each(['admin', 'staff'] as const)(
    '%s can create a linked customer, wallet and CUSTOMER login atomically',
    async (role) => {
      const username = `issued_${role}`;
      const result = await create(
        {
          displayName: `Khách ${role} cấp`,
          citizenId: role === 'admin' ? '000001000001' : '000001000002',
          account: { username: ` ${username.toUpperCase()} `, password: PASSWORD },
        },
        role === 'admin' ? admin : staff,
      ).expect(201);
      expect(result.body).toMatchObject({
        hasPortalAccount: true,
        walletBalanceVnd: 0,
        account: { username, status: 'ACTIVE' },
      });
      expect(JSON.stringify(result.body)).not.toMatch(/password|argon2/i);
      const user = await prisma.user.findUniqueOrThrow({ where: { username }, include: { role: true } });
      expect(user.role.code).toBe('CUSTOMER');
      expect(user.passwordHash).not.toBe(PASSWORD);
      expect(await app.get(PasswordService).verify(user.passwordHash, PASSWORD)).toBe(true);
      const audit = await prisma.auditLog.findFirstOrThrow({
        where: { action: 'USER_CREATED', entityId: user.id },
      });
      const actor = await prisma.user.findUniqueOrThrow({
        where: { username: role === 'admin' ? 'admin' : 'staff1' },
      });
      expect(audit.actorId).toBe(actor.id);
      expect(JSON.stringify({ before: audit.beforeRedacted, after: audit.afterRedacted })).not.toMatch(
        /Welcome!23456|argon2/,
      );
      const login = await loginAs(app, username, PASSWORD);
      const me = await http().get('/api/v1/me').set('Cookie', login.cookies).expect(200);
      expect(me.body).toMatchObject({
        user: { username, role: 'CUSTOMER' },
        customer: { id: result.body.id },
        walletBalanceVnd: 0,
      });
      await http().get('/api/v1/users').set('Cookie', login.cookies).expect(403);
      await http().get('/api/v1/customers').set('Cookie', login.cookies).expect(403);
    },
  );

  it('can find an issued account by username without returning a password', async () => {
    const found = await http()
      .get('/api/v1/customers?q=ISSUED_STAFF')
      .set('Cookie', staff.cookies)
      .expect(200);
    expect(found.body.items).toHaveLength(1);
    expect(found.body.items[0].account.username).toBe('issued_staff');
    expect(JSON.stringify(found.body)).not.toMatch(/password|argon2/i);
  });

  it('grants a login to an existing customer without replacing their wallet or balance', async () => {
    const c = await guest();
    const topup = await withSession(http().post(`/api/v1/wallets/${c.id}/top-ups`), staff)
      .set('Idempotency-Key', `issue-topup-${c.id}`)
      .send({ amountVnd: 30000, method: 'CASH', cashReceivedConfirmed: true })
      .expect(201);
    const issued = await grant(c.id, { username: 'existing_member', password: PASSWORD }).expect(201);
    expect(issued.body).toMatchObject({
      id: c.id,
      walletId: c.walletId,
      walletBalanceVnd: 30000,
      account: { username: 'existing_member' },
    });
    const login = await loginAs(app, 'existing_member', PASSWORD);
    const me = await http().get('/api/v1/me').set('Cookie', login.cookies).expect(200);
    expect(me.body.walletBalanceVnd).toBe(30000);
    const transactions = await http().get('/api/v1/me/transactions').set('Cookie', login.cookies).expect(200);
    expect(transactions.body.items.map((t: { id: string }) => t.id)).toEqual([topup.body.transaction.id]);
    const ownSessions = await http().get('/api/v1/me/sessions').set('Cookie', login.cookies).expect(200);
    expect(ownSessions.body.items).toEqual([]);
    const before = await prisma.user.count();
    await grant(c.id, { username: 'replacement_user', password: PASSWORD }).expect(409);
    expect(await prisma.user.count()).toBe(before);
  });

  it('rolls back customer, wallet and audit when a login name already exists', async () => {
    const before = {
      customers: await prisma.customer.count(),
      wallets: await prisma.walletAccount.count(),
      audits: await prisma.auditLog.count(),
    };
    await create({
      displayName: 'Không được tạo dở dang',
      citizenId: '000003000001',
      account: { username: ' CUSTOMER01 ', password: PASSWORD },
    }).expect(409);
    expect(await prisma.customer.count()).toBe(before.customers);
    expect(await prisma.walletAccount.count()).toBe(before.wallets);
    expect(await prisma.auditLog.count()).toBe(before.audits);
  });

  it('serializes two grants for one customer and creates exactly one user', async () => {
    const c = await guest();
    const before = await prisma.user.count();
    const results = await Promise.all([
      grant(c.id, { username: 'race_member_a', password: PASSWORD }),
      grant(c.id, { username: 'race_member_b', password: PASSWORD }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.user.count()).toBe(before + 1);
  });

  it('does not allow staff to choose ADMIN/STAFF privileges or attach an existing user', async () => {
    const c = await guest();
    await create({
      displayName: 'Sai vai trò',
      citizenId: '000003000002',
      account: { username: 'bad_member', password: PASSWORD, roleCode: 'ADMIN' },
    }).expect(422);
    await grant(c.id, { username: 'bad_member', password: PASSWORD, roleCode: 'STAFF' }).expect(422);
    await grant(c.id, {
      username: 'bad_member',
      password: PASSWORD,
      userId: '00000000-0000-4000-8000-000000000000',
    }).expect(422);
    await withSession(http().post('/api/v1/users'), staff)
      .send({ username: 'escalate_staff', password: PASSWORD, roleCode: 'STAFF' })
      .expect(403);
    await withSession(http().post('/api/v1/users'), admin)
      .send({ username: 'orphan_member', password: PASSWORD, roleCode: 'CUSTOMER' })
      .expect(422);
    expect(await prisma.customer.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ userId: null });
  });

  it('rejects malformed credentials, short passwords and passwords containing the username', async () => {
    await create({
      displayName: 'Mật khẩu yếu',
      account: { username: 'short_member', password: 'short' },
    }).expect(422);
    await create({
      displayName: 'Mật khẩu trùng tên',
      citizenId: '000003000003',
      account: { username: 'same_member', password: 'same_member1234' },
    }).expect(422);
    await create({ displayName: 'Mã sai', account: { username: 'bad <script>', password: PASSWORD } }).expect(
      422,
    );
    await create({ displayName: 'Sai cấu trúc', account: [] }).expect(422);
  });

  it('rejects anonymous/customer provisioning and reports a missing customer safely', async () => {
    const c = await guest();
    await http()
      .post('/api/v1/customers')
      .send({ displayName: 'Tự đăng ký', account: { username: 'self_signup', password: PASSWORD } })
      .expect(401);
    await create({ displayName: 'Khách tự tạo' }, customer).expect(403);
    await grant(c.id, { username: 'self_issued', password: PASSWORD }, customer).expect(403);
    await grant('00000000-0000-4000-8000-000000000000', {
      username: 'missing_member',
      password: PASSWORD,
    }).expect(404);
  });
});
