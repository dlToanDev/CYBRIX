import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PasswordService } from '../src/modules/auth/password.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freeAllStations } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

const OLD_PASSWORD = 'Before-pass-234';
const NEW_PASSWORD = 'After-pass-987';

describe('Customer account inspection, password reset and locking (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staff: Session;
  let admin: Session;
  let customer: Session;
  let seq = 0;
  const http = () => request(app.getHttpServer());
  const action = (id: string, command: string, actor = staff, body?: object) =>
    withSession(http().post(`/api/v1/customers/${id}/account/${command}`), actor).send(body ?? {});
  const inspect = (id: string, actor = staff) =>
    http().get(`/api/v1/customers/${id}/account`).set('Cookie', actor.cookies);
  async function member() {
    seq++;
    const username = `managed_member_${seq}`;
    const res = await withSession(http().post('/api/v1/customers'), staff)
      .send({
        displayName: `Khách quản lý ${seq}`,
        citizenId: `000008${String(seq).padStart(6, '0')}`,
        account: { username, password: OLD_PASSWORD },
      })
      .expect(201);
    return { ...res.body, username } as { id: string; username: string; walletId: string };
  }
  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  afterAll(async () => app.close());

  it.each(['staff', 'admin'] as const)(
    '%s can reset only a linked customer password and revoke their old sessions',
    async (role) => {
      const c = await member();
      const actor = role === 'admin' ? admin : staff;
      const oldLogin = await loginAs(app, c.username, OLD_PASSWORD);
      const before = await inspect(c.id, actor).expect(200);
      expect(before.body.account).toMatchObject({
        username: c.username,
        status: 'ACTIVE',
        activeLoginSessions: 1,
      });
      expect(before.body.account.lastLoginAt).toBeTruthy();
      expect(before.headers['cache-control']).toBe('no-store');
      const reset = await action(c.id, 'reset-password', actor, { newPassword: NEW_PASSWORD }).expect(200);
      expect(reset.body).toEqual({ username: c.username, status: 'ACTIVE' });
      expect(JSON.stringify(reset.body)).not.toMatch(/After-pass|passwordHash|argon2/);
      await http().get('/api/v1/auth/me').set('Cookie', oldLogin.cookies).expect(401);
      await http()
        .post('/api/v1/auth/login')
        .send({ username: c.username, password: OLD_PASSWORD })
        .expect(401);
      await loginAs(app, c.username, NEW_PASSWORD);
      await http().get('/api/v1/auth/me').set('Cookie', actor.cookies).expect(200);
      const info = await inspect(c.id, actor).expect(200);
      expect(info.body.account.passwordChangedAt).toBeTruthy();
      expect(JSON.stringify(info.body)).not.toMatch(/After-pass|passwordHash|argon2/);
      const user = await prisma.user.findUniqueOrThrow({ where: { username: c.username } });
      const audit = await prisma.auditLog.findFirstOrThrow({
        where: { action: 'PASSWORD_RESET', entityId: user.id },
      });
      const actorUser = await prisma.user.findUniqueOrThrow({
        where: { username: role === 'admin' ? 'admin' : 'staff1' },
      });
      expect(audit.actorId).toBe(actorUser.id);
      expect(JSON.stringify(audit.afterRedacted)).not.toContain(NEW_PASSWORD);
    },
  );

  it('locks/unlocks login, keeps a reset account locked, and preserves wallet and gaming session', async () => {
    const c = await member();
    await freeAllStations(prisma);
    await withSession(http().post(`/api/v1/wallets/${c.id}/top-ups`), staff)
      .set('Idempotency-Key', `management-topup-${c.id}`)
      .send({ amountVnd: 50000, method: 'CASH', cashReceivedConfirmed: true })
      .expect(201);
    const station = await prisma.station.findUniqueOrThrow({ where: { code: 'PC-04' } });
    const playing = await withSession(http().post('/api/v1/gaming-sessions'), staff)
      .send({ stationId: station.id, customerId: c.id })
      .expect(201);
    const login = await loginAs(app, c.username, OLD_PASSWORD);
    await action(c.id, 'lock').expect(200);
    await http().get('/api/v1/auth/me').set('Cookie', login.cookies).expect(401);
    await http()
      .post('/api/v1/auth/login')
      .send({ username: c.username, password: OLD_PASSWORD })
      .expect(401);
    expect((await inspect(c.id).expect(200)).body.account).toMatchObject({
      status: 'LOCKED',
      activeLoginSessions: 0,
    });
    const reset = await action(c.id, 'reset-password', staff, { newPassword: NEW_PASSWORD }).expect(200);
    expect(reset.body.status).toBe('LOCKED');
    await http()
      .post('/api/v1/auth/login')
      .send({ username: c.username, password: NEW_PASSWORD })
      .expect(401);
    await action(c.id, 'unlock').expect(200);
    await loginAs(app, c.username, NEW_PASSWORD);
    expect((await prisma.walletAccount.findUniqueOrThrow({ where: { customerId: c.id } })).balanceVnd).toBe(
      50000n,
    );
    expect((await prisma.gamingSession.findUniqueOrThrow({ where: { id: playing.body.id } })).status).toBe(
      'ACTIVE',
    );
  });

  it('does not permit a pending old-password login to escape a concurrent password reset', async () => {
    const c = await member();
    const passwords = app.get(PasswordService);
    const verify = passwords.verify.bind(passwords);
    let resume!: () => void;
    let started!: () => void;
    const paused = new Promise<void>((resolve) => {
      resume = resolve;
    });
    const ready = new Promise<void>((resolve) => {
      started = resolve;
    });
    const spy = jest.spyOn(passwords, 'verify').mockImplementation(async (hash, password) => {
      const valid = await verify(hash, password);
      if (password === OLD_PASSWORD) {
        started();
        await paused;
      }
      return valid;
    });
    try {
      const pending = http()
        .post('/api/v1/auth/login')
        .send({ username: c.username, password: OLD_PASSWORD })
        .then((r) => r);
      await ready;
      await action(c.id, 'reset-password', staff, { newPassword: NEW_PASSWORD }).expect(200);
      resume();
      expect((await pending).status).toBe(401);
    } finally {
      resume();
      spy.mockRestore();
    }
  });

  it('rejects anonymous/member operations and arbitrary privileged target substitution', async () => {
    const c = await member();
    await http().get(`/api/v1/customers/${c.id}/account`).expect(401);
    await inspect(c.id, customer).expect(403);
    for (const command of ['reset-password', 'lock', 'unlock'])
      await action(c.id, command, customer, { newPassword: NEW_PASSWORD }).expect(403);
    await action(c.id, 'reset-password', staff, {
      newPassword: NEW_PASSWORD,
      userId: '00000000-0000-4000-8000-000000000000',
    }).expect(422);
    const privileged = await prisma.role.findUniqueOrThrow({ where: { code: 'ADMIN' } });
    await prisma.user.update({ where: { username: c.username }, data: { roleId: privileged.id } });
    await inspect(c.id).expect(409);
    await action(c.id, 'reset-password', staff, { newPassword: NEW_PASSWORD }).expect(409);
    await action(c.id, 'lock').expect(409);
    await action(c.id, 'unlock').expect(409);
    const user = await prisma.user.findUniqueOrThrow({ where: { username: c.username } });
    expect(user.status).toBe('ACTIVE');
    expect(await app.get(PasswordService).verify(user.passwordHash, OLD_PASSWORD)).toBe(true);
  });

  it('handles a walk-in/missing customer and rejects invalid reset passwords', async () => {
    const guest = await withSession(http().post('/api/v1/customers'), staff)
      .send({ displayName: 'Chưa có tài khoản' })
      .expect(201);
    expect((await inspect(guest.body.id).expect(200)).body).toEqual({ account: null });
    await action(guest.body.id, 'reset-password', staff, { newPassword: NEW_PASSWORD }).expect(409);
    await action(guest.body.id, 'lock').expect(409);
    await inspect('00000000-0000-4000-8000-000000000000').expect(404);
    await action('00000000-0000-4000-8000-000000000000', 'unlock').expect(404);
    const c = await member();
    await action(c.id, 'reset-password', staff, { newPassword: 'short' }).expect(422);
    await action(c.id, 'reset-password', staff, { newPassword: `${c.username}password` }).expect(422);
  });
});
