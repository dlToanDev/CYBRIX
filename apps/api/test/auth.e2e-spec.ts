import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

const ADMIN = { username: 'admin', password: TEST_SEED.SEED_ADMIN_PASSWORD };
const STAFF = { username: 'staff1', password: TEST_SEED.SEED_STAFF_PASSWORD };

describe('Authentication (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  beforeEach(async () => runSeed(prisma, TEST_SEED));
  afterAll(async () => app.close());

  it('login đúng → cookie cg_sid HttpOnly + SameSite=Lax; /auth/me trả role ADMIN và permissions', async () => {
    const res = await http().post('/api/v1/auth/login').send(ADMIN).expect(200);
    const cookies = ([] as string[]).concat(res.headers['set-cookie']);
    const sid = cookies.find((c) => c.startsWith('cg_sid='))!;
    expect(sid).toMatch(/HttpOnly/i);
    expect(sid).toMatch(/SameSite=Lax/i);
    expect(cookies.find((c) => c.startsWith('cg_csrf='))).not.toMatch(/HttpOnly/i);
    expect(res.body.user).toMatchObject({ username: 'admin', role: 'ADMIN' });
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    const me = await http().get('/api/v1/auth/me').set('Cookie', s.cookies).expect(200);
    expect(me.body.user.role).toBe('ADMIN');
    expect(me.body.user.permissions).toContain('pricing.manage');
  });

  it('username không phân biệt hoa thường', async () => {
    await http().post('/api/v1/auth/login').send({ ...ADMIN, username: 'ADMIN' }).expect(200);
  });

  it('DB lưu token dạng sha256, không lưu token thô', async () => {
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    const raw = s.cookies.find((c) => c.startsWith('cg_sid='))!.split('=')[1];
    expect(await prisma.authSession.count({ where: { tokenHash: raw } })).toBe(0);
  });

  it('sai mật khẩu và user không tồn tại trả cùng status + body (trừ requestId)', async () => {
    const a = await http().post('/api/v1/auth/login').send({ username: 'admin', password: 'wrong-password' });
    const b = await http().post('/api/v1/auth/login').send({ username: 'ghost-user', password: 'wrong-password' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    const strip = (x: { error: Record<string, unknown> }) => ({ ...x.error, requestId: undefined });
    expect(strip(a.body)).toEqual(strip(b.body));
    expect(a.body.error.message).toBe('Tên đăng nhập hoặc mật khẩu không đúng');
  });

  it('SEC-05: 5 lần sai → lần 6 dù đúng mật khẩu vẫn 401; có 5 event AUTH_LOGIN_FAILED không chứa password', async () => {
    const before = await prisma.systemEvent.count({ where: { eventType: 'AUTH_LOGIN_FAILED' } });
    for (let i = 0; i < 5; i++) {
      await http().post('/api/v1/auth/login').send({ username: 'staff1', password: 'wrong-password' }).expect(401);
    }
    await http().post('/api/v1/auth/login').send(STAFF).expect(401);
    const events = await prisma.systemEvent.findMany({
      where: { eventType: 'AUTH_LOGIN_FAILED' }, orderBy: { id: 'asc' }, skip: before,
    });
    expect(events.length).toBe(6);
    expect(events.slice(0, 5).every((e) => (e.metadata as { reason: string }).reason === 'BAD_CREDENTIALS')).toBe(true);
    expect((events[5].metadata as { reason: string }).reason).toBe('LOCKED');
    expect(JSON.stringify(events.map((e) => e.metadata))).not.toContain('wrong-password');
    const u = await prisma.user.findUniqueOrThrow({ where: { username: 'staff1' } });
    expect(u.lockedUntil!.getTime()).toBeGreaterThan(Date.now() + 14 * 60_000);
  });

  it('đăng nhập thành công ghi AUTH_LOGIN_SUCCESS và reset bộ đếm sai', async () => {
    await http().post('/api/v1/auth/login').send({ username: 'staff1', password: 'wrong-password' }).expect(401);
    await http().post('/api/v1/auth/login').send(STAFF).expect(200);
    const u = await prisma.user.findUniqueOrThrow({ where: { username: 'staff1' } });
    expect(u.failedLoginCount).toBe(0);
    expect(await prisma.systemEvent.count({ where: { eventType: 'AUTH_LOGIN_SUCCESS', actorId: u.id } })).toBeGreaterThan(0);
  });

  it('SEC-10: session quá hạn idle → /auth/me 401', async () => {
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    await prisma.authSession.updateMany({ data: { lastSeenAt: new Date(Date.now() - 31 * 60_000) } });
    await http().get('/api/v1/auth/me').set('Cookie', s.cookies).expect(401);
  });

  it('SEC-10: session quá hạn tuyệt đối → 401', async () => {
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    await prisma.authSession.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await http().get('/api/v1/auth/me').set('Cookie', s.cookies).expect(401);
  });

  it('không cookie → /auth/me 401 UNAUTHENTICATED', async () => {
    const res = await http().get('/api/v1/auth/me').expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('logout xong dùng lại cookie cũ → 401', async () => {
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    await withSession(http().post('/api/v1/auth/logout'), s).expect(204);
    await http().get('/api/v1/auth/me').set('Cookie', s.cookies).expect(401);
  });

  it('POST có cookie nhưng thiếu X-CSRF-Token → 403 CSRF_INVALID', async () => {
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    const res = await http().post('/api/v1/auth/logout').set('Cookie', s.cookies).expect(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
    await http().post('/api/v1/auth/logout').set('Cookie', s.cookies).set('X-CSRF-Token', 'sai').expect(403);
  });

  it('change-password: mật khẩu mới 9 ký tự → 422; chứa username → 422', async () => {
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    await withSession(http().post('/api/v1/auth/change-password'), s)
      .send({ currentPassword: ADMIN.password, newPassword: 'short-123' })
      .expect(422);
    const res = await withSession(http().post('/api/v1/auth/change-password'), s)
      .send({ currentPassword: ADMIN.password, newPassword: 'my-ADMIN-pass-1' })
      .expect(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('change-password: mật khẩu hiện tại sai → 401, không đổi', async () => {
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    await withSession(http().post('/api/v1/auth/change-password'), s)
      .send({ currentPassword: 'not-current-pw', newPassword: 'Brand-new-pass-1' })
      .expect(401);
    await loginAs(app, ADMIN.username, ADMIN.password);
  });

  it('change-password thành công → session khác bị revoke, session hiện tại vẫn dùng được, login bằng mật khẩu mới', async () => {
    const other = await loginAs(app, ADMIN.username, ADMIN.password);
    const s = await loginAs(app, ADMIN.username, ADMIN.password);
    await withSession(http().post('/api/v1/auth/change-password'), s)
      .send({ currentPassword: ADMIN.password, newPassword: 'Brand-new-pass-1' })
      .expect(204);
    await http().get('/api/v1/auth/me').set('Cookie', other.cookies).expect(401);
    await http().get('/api/v1/auth/me').set('Cookie', s.cookies).expect(200);
    await loginAs(app, 'admin', 'Brand-new-pass-1');
  });

  it('response login/me không chứa password_hash', async () => {
    const res = await http().post('/api/v1/auth/login').send(ADMIN).expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/argon2|passwordHash|password_hash/);
  });

  it('Review F1: 10 lần sai song song vẫn khóa tài khoản (bộ đếm atomic)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, () => http().post('/api/v1/auth/login').send({ username: 'staff2', password: 'wrong-password' })),
    );
    const u = await prisma.user.findUniqueOrThrow({ where: { username: 'staff2' } });
    expect(u.lockedUntil).not.toBeNull();
    await http().post('/api/v1/auth/login').send({ username: 'staff2', password: TEST_SEED.SEED_STAFF_PASSWORD }).expect(401);
  });
});
