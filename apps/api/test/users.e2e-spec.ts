import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('User management (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Session;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
  });
  afterAll(async () => app.close());

  async function createUser(username: string, roleCode: string) {
    const res = await withSession(http().post('/api/v1/users'), admin)
      .send({ username, password: 'Strong-pass-99', roleCode })
      .expect(201);
    return res.body as { id: string; username: string; role: string; status: string };
  }

  it('UC-A04: Admin tạo nhân viên → 201, không trả password_hash, có audit USER_CREATED', async () => {
    const u = await createUser('newstaff', 'STAFF');
    expect(u).toMatchObject({ username: 'newstaff', role: 'STAFF', status: 'ACTIVE' });
    expect(JSON.stringify(u)).not.toMatch(/argon2|passwordHash/);
    expect(await prisma.auditLog.count({ where: { action: 'USER_CREATED', entityId: u.id } })).toBe(1);
  });

  it('tạo username trùng (khác hoa thường) → 409; mật khẩu yếu → 422; username sai định dạng → 422', async () => {
    await withSession(http().post('/api/v1/users'), admin)
      .send({ username: 'NEWSTAFF', password: 'Strong-pass-99', roleCode: 'STAFF' })
      .expect(409);
    await withSession(http().post('/api/v1/users'), admin)
      .send({ username: 'weakuser', password: 'short', roleCode: 'STAFF' })
      .expect(422);
    await withSession(http().post('/api/v1/users'), admin)
      .send({ username: 'bad user<script>', password: 'Strong-pass-99', roleCode: 'STAFF' })
      .expect(422);
  });

  it('tạo username trùng chữ thường → 409 CONFLICT', async () => {
    const res = await withSession(http().post('/api/v1/users'), admin)
      .send({ username: 'newstaff', password: 'Strong-pass-99', roleCode: 'STAFF' })
      .expect(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('TC-13: Admin đổi admin2 → STAFF: session cũ 401, đăng nhập lại GET /users 403, audit before ADMIN after STAFF', async () => {
    const a2 = await createUser('admin2', 'ADMIN');
    const s2 = await loginAs(app, 'admin2', 'Strong-pass-99');
    await http().get('/api/v1/users').set('Cookie', s2.cookies).expect(200);

    const res = await withSession(http().patch(`/api/v1/users/${a2.id}/role`), admin).send({ roleCode: 'STAFF' }).expect(200);
    expect(res.body.role).toBe('STAFF');

    await http().get('/api/v1/auth/me').set('Cookie', s2.cookies).expect(401);
    const s2b = await loginAs(app, 'admin2', 'Strong-pass-99');
    await http().get('/api/v1/users').set('Cookie', s2b.cookies).expect(403);

    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'ROLE_CHANGED', entityId: a2.id } });
    expect(log.beforeRedacted).toMatchObject({ role: 'ADMIN' });
    expect(log.afterRedacted).toMatchObject({ role: 'STAFF' });
  });

  it('roleCode không hợp lệ → 422; user không tồn tại → 404', async () => {
    const u = await createUser('roletest', 'STAFF');
    await withSession(http().patch(`/api/v1/users/${u.id}/role`), admin).send({ roleCode: 'ROOT' }).expect(422);
    await withSession(http().patch('/api/v1/users/00000000-0000-4000-8000-000000000000/role'), admin)
      .send({ roleCode: 'STAFF' })
      .expect(404);
    await withSession(http().patch('/api/v1/users/not-a-uuid/role'), admin).send({ roleCode: 'STAFF' }).expect(422);
  });

  it('UC-A06: khóa tài khoản → session hiện tại của user bị 401, login → 401, có USER_LOCKED; mở khóa → login được', async () => {
    const u = await createUser('lockme', 'STAFF');
    const s = await loginAs(app, 'lockme', 'Strong-pass-99');
    const res = await withSession(http().post(`/api/v1/users/${u.id}/lock`), admin).expect(200);
    expect(res.body.status).toBe('LOCKED');
    await http().get('/api/v1/auth/me').set('Cookie', s.cookies).expect(401);
    await http().post('/api/v1/auth/login').send({ username: 'lockme', password: 'Strong-pass-99' }).expect(401);
    expect(await prisma.auditLog.count({ where: { action: 'USER_LOCKED', entityId: u.id } })).toBe(1);

    await withSession(http().post(`/api/v1/users/${u.id}/unlock`), admin).expect(200);
    await loginAs(app, 'lockme', 'Strong-pass-99');
  });

  it('Admin tự khóa mình → 409; tự hạ quyền chính mình → 409', async () => {
    const me = await http().get('/api/v1/auth/me').set('Cookie', admin.cookies).expect(200);
    await withSession(http().post(`/api/v1/users/${me.body.user.id}/lock`), admin).expect(409);
    await withSession(http().patch(`/api/v1/users/${me.body.user.id}/role`), admin).send({ roleCode: 'STAFF' }).expect(409);
  });

  it('GET /roles trả 3 vai trò kèm permissions; PATCH /users/:id sửa email', async () => {
    const roles = await http().get('/api/v1/roles').set('Cookie', admin.cookies).expect(200);
    expect(roles.body.map((r: { code: string }) => r.code).sort()).toEqual(['ADMIN', 'CUSTOMER', 'STAFF']);
    const u = await createUser('emailuser', 'STAFF');
    const res = await withSession(http().patch(`/api/v1/users/${u.id}`), admin).send({ email: 'staff@example.com' }).expect(200);
    expect(res.body.email).toBe('staff@example.com');
    await withSession(http().patch(`/api/v1/users/${u.id}`), admin).send({ email: 'not-an-email' }).expect(422);
  });
});
