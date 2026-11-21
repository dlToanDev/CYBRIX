import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('Customers (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staff: Session;
  let customer: Session;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  afterAll(async () => app.close());

  it('UC-C01: Staff tạo khách → 201, có ví số dư 0, audit CUSTOMER_CREATED', async () => {
    const res = await withSession(http().post('/api/v1/customers'), staff).send({ displayName: 'Nguyễn Văn A', phone: '0901234567' }).expect(201);
    expect(res.body).toMatchObject({ displayName: 'Nguyễn Văn A', phone: '0901234567', walletBalanceVnd: 0, isSimulated: false });
    expect(await prisma.walletAccount.count({ where: { customerId: res.body.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: 'CUSTOMER_CREATED', entityId: res.body.id } })).toBe(1);
  });

  it('SEC-03: display_name "<img src=x onerror=alert(1)>" lưu nguyên văn, trả JSON application/json', async () => {
    const xss = '<img src=x onerror=alert(1)>';
    const res = await withSession(http().post('/api/v1/customers'), staff).send({ displayName: xss }).expect(201);
    expect(res.headers['content-type']).toMatch(/^application\/json/);
    expect(res.body.displayName).toBe(xss);
    const got = await http().get(`/api/v1/customers/${res.body.id}`).set('Cookie', staff.cookies).expect(200);
    expect(got.headers['content-type']).toMatch(/^application\/json/);
    expect(got.body.displayName).toBe(xss);
  });

  it('UC-C02: tìm theo tên (không phân biệt hoa thường) và số điện thoại; phân trang', async () => {
    await withSession(http().post('/api/v1/customers'), staff).send({ displayName: 'Trần Thị Bình', phone: '0987000111' }).expect(201);
    const byName = await http().get('/api/v1/customers?q=trần thị').set('Cookie', staff.cookies).expect(200);
    expect(byName.body.items.map((c: { displayName: string }) => c.displayName)).toContain('Trần Thị Bình');
    const byPhone = await http().get('/api/v1/customers?q=0987000').set('Cookie', staff.cookies).expect(200);
    expect(byPhone.body.items).toHaveLength(1);
    const page = await http().get('/api/v1/customers?q=Khách demo&limit=5&page=2').set('Cookie', staff.cookies).expect(200);
    expect(page.body).toMatchObject({ page: 2, total: 20 });
    expect(page.body.items).toHaveLength(5);
  });

  it("SEC-04: q=\"' OR 1=1 --\" trả 0 kết quả, không lỗi 500", async () => {
    const res = await http().get(`/api/v1/customers?q=${encodeURIComponent("' OR 1=1 --")}`).set('Cookie', staff.cookies).expect(200);
    expect(res.body.items).toHaveLength(0);
    const pct = await http().get(`/api/v1/customers?q=${encodeURIComponent('%')}`).set('Cookie', staff.cookies).expect(200);
    expect(pct.body.items).toHaveLength(0);
  });

  it('q dài > 50 ký tự → 422; displayName rỗng → 422; phone sai → 422', async () => {
    await http().get(`/api/v1/customers?q=${'a'.repeat(51)}`).set('Cookie', staff.cookies).expect(422);
    await withSession(http().post('/api/v1/customers'), staff).send({ displayName: '   ' }).expect(422);
    await withSession(http().post('/api/v1/customers'), staff).send({ displayName: 'X', phone: 'abc' }).expect(422);
  });

  it('PATCH /customers/:id sửa tên/sđt; id không tồn tại → 404', async () => {
    const c = await withSession(http().post('/api/v1/customers'), staff).send({ displayName: 'Sửa tôi' }).expect(201);
    const res = await withSession(http().patch(`/api/v1/customers/${c.body.id}`), staff).send({ displayName: 'Đã sửa', phone: '0911222333' }).expect(200);
    expect(res.body).toMatchObject({ displayName: 'Đã sửa', phone: '0911222333' });
    await http().get('/api/v1/customers/00000000-0000-4000-8000-000000000000').set('Cookie', staff.cookies).expect(404);
  });

  it('Customer role gọi /customers → 403', async () => {
    await http().get('/api/v1/customers').set('Cookie', customer.cookies).expect(403);
    await withSession(http().post('/api/v1/customers'), customer).send({ displayName: 'x' }).expect(403);
  });
});
