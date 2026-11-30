import { INestApplication } from '@nestjs/common';
import { randomBytes, randomUUID } from 'crypto';
import sharp from 'sharp';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { Clock } from '../src/common/clock';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freshZone } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('Menu and station orders (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  let staff: Session;
  let seq = 0;
  const password = 'Menu_Order_Strong!2026';
  const http = () => request(app.getHttpServer());
  const get = (path: string, actor: Session) => withSession(http().get(`/api/v1${path}`), actor);
  const post = (path: string, actor: Session, body: object, key?: string) => {
    const req = withSession(http().post(`/api/v1${path}`), actor);
    if (key) req.set('Idempotency-Key', key);
    return req.send(body);
  };
  const patch = (path: string, actor: Session, body: object) =>
    withSession(http().patch(`/api/v1${path}`), actor).send(body);
  async function menuItem(extra: object = {}) {
    seq++;
    return (
      await post('/menu', staff, {
        code: `M${Date.now().toString(36)}${seq}`.toUpperCase(),
        name: `Món thử ${seq}`,
        category: 'FOOD',
        priceVnd: 20_000,
        description: 'Phục vụ nóng',
        ...extra,
      }).expect(201)
    ).body;
  }
  async function playing() {
    seq++;
    const username = `order_${Date.now()}_${seq}`;
    const customer = (
      await post('/customers', staff, {
        displayName: `Khách gọi món ${seq}`,
        citizenId: `${Date.now()}${seq}`.slice(-12),
        account: { username, password },
      }).expect(201)
    ).body;
    await post(
      `/wallets/${customer.id}/top-ups`,
      staff,
      { amountVnd: 50_000, method: 'CASH', cashReceivedConfirmed: true },
      randomUUID(),
    ).expect(201);
    const actor = await loginAs(app, username, password);
    const { station } = await freshZone(db);
    const state = (await post('/client/connect', actor, { stationCode: station.code }).expect(200)).body;
    return { actor, customer, username, station, sessionId: state.sessionId };
  }
  const body = (item: { id: string; priceVnd: number }, quantity = 2) => ({
    items: [{ menuItemId: item.id, quantity, expectedPriceVnd: item.priceVnd }],
    note: 'Không cay, giao tại máy',
  });
  const order = async (p: Awaited<ReturnType<typeof playing>>, item: { id: string; priceVnd: number }) =>
    (await post('/orders', p.actor, body(item), randomUUID()).expect(201)).body;
  async function served(o: { id: string; version: number }) {
    let current = o;
    for (const status of ['CONFIRMED', 'PREPARING', 'READY', 'SERVED'])
      current = (
        await patch(`/orders/${o.id}/status`, staff, { status, version: current.version }).expect(200)
      ).body;
    return current;
  }
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    await runSeed(db, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => app?.close());

  it('requires login, blocks service tokens and enforces CSRF and customer restrictions', async () => {
    await http().get('/api/v1/menu').expect(401);
    await http()
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .expect(403);
    await http().post('/api/v1/menu').set('Cookie', staff.cookies).send({}).expect(403);
    const p = await playing();
    await get('/menu', p.actor).expect(200);
    await get('/menu?includeInactive=true', p.actor).expect(403);
    await post('/menu', p.actor, {}).expect(403);
    await get('/orders/pending-count', p.actor).expect(403);
    await post('/orders', staff, { items: [] }, randomUUID()).expect(422);
  });

  it('validates menu and prevents duplicate codes, stale edits and hidden-menu disclosure', async () => {
    const item = await menuItem();
    await post('/menu', staff, {
      ...item,
      id: undefined,
      version: undefined,
      createdAt: undefined,
      updatedAt: undefined,
      imageUrl: undefined,
    }).expect(409);
    await post('/menu', staff, { code: 'BAD', name: ' ', category: 'FOOD', priceVnd: 0 }).expect(422);
    const { id, createdAt: _createdAt, updatedAt: _updatedAt, imageUrl: _imageUrl, ...data } = item;
    await patch(`/menu/${id}`, staff, { ...data, active: false }).expect(200);
    await patch(`/menu/${id}`, staff, { ...data, priceVnd: 25_000 }).expect(409);
    const p = await playing();
    expect((await get('/menu', p.actor)).body.some((i: { id: string }) => i.id === id)).toBe(false);
    expect(
      (await get('/menu?includeInactive=true', staff)).body.some((i: { id: string }) => i.id === id),
    ).toBe(true);
  });

  it('derives customer and machine on server, snapshots prices, and does not charge the gaming wallet', async () => {
    const p = await playing();
    const item = await menuItem();
    const before = await db.walletAccount.findUniqueOrThrow({ where: { customerId: p.customer.id } });
    const o = await order(p, item);
    expect(o).toMatchObject({
      sessionId: p.sessionId,
      stationCode: p.station.code,
      customerName: p.customer.displayName,
      totalVnd: 40_000,
      status: 'PENDING',
      paymentStatus: 'UNPAID',
    });
    expect(o.code).toMatch(/^OD-\d+$/);
    expect(o.items[0]).toMatchObject({ name: item.name, unitPriceVnd: 20_000, quantity: 2 });
    await db.menuItem.update({ where: { id: item.id }, data: { name: 'Tên đã sửa', priceVnd: 25_000 } });
    const history = (await get(`/orders/${o.id}`, p.actor).expect(200)).body;
    expect(history.items[0]).toMatchObject({ name: item.name, unitPriceVnd: 20_000 });
    expect(
      (await db.walletAccount.findUniqueOrThrow({ where: { customerId: p.customer.id } })).balanceVnd,
    ).toBe(before.balanceVnd);
  });

  it('requires idempotency and collapses concurrent retries to one order; changed request is rejected', async () => {
    const p = await playing();
    const item = await menuItem();
    const key = randomUUID();
    await post('/orders', p.actor, body(item)).expect(400);
    const results = await Promise.all([
      post('/orders', p.actor, body(item), key),
      post('/orders', p.actor, body(item), key),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(await db.serviceOrder.count({ where: { sessionId: p.sessionId } })).toBe(1);
    await post('/orders', p.actor, body(item, 3), key).expect(422);
  });

  it('rejects injected identity/price, empty carts, invalid quantities and duplicate items', async () => {
    const p = await playing();
    const item = await menuItem();
    const valid = body(item);
    for (const invalid of [
      { ...valid, customerId: p.customer.id },
      { ...valid, sessionId: p.sessionId },
      { ...valid, totalVnd: 1 },
      { items: [] },
      { items: [valid.items[0], valid.items[0]] },
      { items: [{ ...valid.items[0], quantity: 0 }] },
      { items: [{ ...valid.items[0], quantity: 100 }] },
      { items: [{ ...valid.items[0], quantity: 1.5 }] },
      { ...valid, note: 'x'.repeat(501) },
    ])
      await post('/orders', p.actor, invalid, randomUUID()).expect(422);
    expect(await db.serviceOrder.count({ where: { sessionId: p.sessionId } })).toBe(0);
  });

  it('rejects unavailable, discontinued and changed-price menu items without creating partial orders', async () => {
    const p = await playing();
    const item = await menuItem();
    for (const data of [
      { available: false },
      { available: true, active: false },
      { active: true, priceVnd: 25_000 },
    ]) {
      await db.menuItem.update({ where: { id: item.id }, data });
      await post('/orders', p.actor, body(item), randomUUID()).expect(409);
    }
    expect(await db.serviceOrder.count({ where: { sessionId: p.sessionId } })).toBe(0);
  });

  it('isolates order history and cancellation from other customers, including guessed session filters', async () => {
    const p = await playing();
    const other = await playing();
    const item = await menuItem();
    const o = await order(p, item);
    await get(`/orders/${o.id}`, other.actor).expect(404);
    const list = await get(`/orders?sessionId=${p.sessionId}`, other.actor).expect(200);
    expect(list.body.total).toBe(0);
    await patch(`/orders/${o.id}/status`, other.actor, { status: 'CANCELLED', version: 0 }).expect(404);
    await post(`/orders/${o.id}/confirm-cash`, p.actor, { cashReceivedConfirmed: true }, randomUUID()).expect(
      403,
    );
  });

  it('requires the customer browser bound to the active station', async () => {
    const p = await playing();
    const item = await menuItem();
    const otherBrowser = await loginAs(app, p.username, password);
    await post('/orders', otherBrowser, body(item), randomUUID()).expect(409);
    await post('/client/disconnect', p.actor, {}).expect(200);
    await post('/orders', p.actor, body(item), randomUUID()).expect(409);
  });

  it('rejects stale heartbeat and ended sessions but retains readable history', async () => {
    const p = await playing();
    const item = await menuItem();
    const o = await order(p, item);
    jest.spyOn(app.get(Clock), 'now').mockReturnValue(new Date(Date.now() + 46_000));
    await post('/orders', p.actor, body(item), randomUUID()).expect(409);
    jest.restoreAllMocks();
    await post('/client/end', p.actor, {}, randomUUID()).expect(200);
    await post('/orders', p.actor, body(item), randomUUID()).expect(409);
    await get(`/orders/${o.id}`, p.actor).expect(200);
  });

  it('lets customers cancel only pending orders and refuses preparation or cancelling after acceptance', async () => {
    const p = await playing();
    const item = await menuItem();
    const o = await order(p, item);
    await patch(`/orders/${o.id}/status`, p.actor, { status: 'PREPARING', version: 0 }).expect(409);
    const cancelled = await patch(`/orders/${o.id}/status`, p.actor, {
      status: 'CANCELLED',
      version: 0,
      reason: 'Đổi ý',
    }).expect(200);
    expect(cancelled.body).toMatchObject({
      status: 'CANCELLED',
      paymentStatus: 'VOID',
      cancellationReason: 'Đổi ý',
    });
    const second = await order(p, item);
    await patch(`/orders/${second.id}/status`, staff, { status: 'CONFIRMED', version: 0 }).expect(200);
    await patch(`/orders/${second.id}/status`, p.actor, { status: 'CANCELLED', version: 1 }).expect(409);
  });

  it('enforces sequential staff transitions and detects simultaneous stale updates', async () => {
    const p = await playing();
    const item = await menuItem();
    const o = await order(p, item);
    await patch(`/orders/${o.id}/status`, staff, { status: 'SERVED', version: 0 }).expect(409);
    const results = await Promise.all([
      patch(`/orders/${o.id}/status`, staff, { status: 'CONFIRMED', version: 0 }),
      patch(`/orders/${o.id}/status`, staff, { status: 'CANCELLED', version: 0 }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('confirms cash exactly once only after service and only with explicit receipt acknowledgement', async () => {
    const p = await playing();
    const item = await menuItem();
    const o = await order(p, item);
    const pay = (data: object = { cashReceivedConfirmed: true }, key = randomUUID()) =>
      post(`/orders/${o.id}/confirm-cash`, staff, data, key);
    await pay().expect(409);
    await served(o);
    const beforeRevenue = (await get('/dashboard/summary', staff).expect(200)).body;
    await pay({ cashReceivedConfirmed: false }).expect(422);
    await pay({}).expect(422);
    await post(`/orders/${o.id}/confirm-cash`, staff, { cashReceivedConfirmed: true }).expect(400);
    const paid = await Promise.all([pay(), pay()]);
    expect(paid.map((r) => r.status)).toEqual([200, 200]);
    expect(paid[0].body.paymentStatus).toBe('PAID');
    expect(await db.auditLog.count({ where: { entityId: o.id, action: 'ORDER_PAYMENT_CONFIRMED' } })).toBe(1);
    const afterRevenue = (await get('/dashboard/summary', staff).expect(200)).body;
    expect(afterRevenue.revenueTodayVnd - beforeRevenue.revenueTodayVnd).toBe(40_000);
    expect(afterRevenue.serviceRevenueTodayVnd - beforeRevenue.serviceRevenueTodayVnd).toBe(40_000);
    await patch(`/orders/${o.id}/status`, staff, {
      status: 'CANCELLED',
      version: paid[0].body.version,
    }).expect(409);
    const unpaid = (await get(`/orders?sessionId=${p.sessionId}&unpaid=true`, staff)).body;
    expect(unpaid.total).toBe(0);
  });

  it('filters and paginates orders, excludes cancelled orders from unpaid and counts pending orders', async () => {
    const p = await playing();
    const item = await menuItem();
    const a = await order(p, item);
    await order(p, item);
    await patch(`/orders/${a.id}/status`, p.actor, { status: 'CANCELLED', version: 0 }).expect(200);
    const pending = (await get(`/orders?sessionId=${p.sessionId}&status=PENDING&limit=1`, staff).expect(200))
      .body;
    expect(pending.total).toBe(1);
    expect(pending.items).toHaveLength(1);
    expect(
      (await get(`/orders?sessionId=${p.sessionId}&unpaid=true&status=CANCELLED`, staff)).body.total,
    ).toBe(0);
    expect((await get('/orders/pending-count', staff).expect(200)).body.count).toBeGreaterThan(0);
    expect((await get(`/orders?q=${p.station.code}`, staff)).body.total).toBe(2);
    await get('/orders?limit=100', staff).expect(422);
  });

  it('stores a photo atomically, serves authenticated WebP and keeps binary/base64 out of menu and audits', async () => {
    // An actual file >100 KB verifies that menu photo writes bypass only the default 100 KB JSON limit.
    const png = await sharp(randomBytes(256 * 256 * 3), { raw: { width: 256, height: 256, channels: 3 } })
      .png()
      .toBuffer();
    const image = `data:image/png;base64,${png.toString('base64')}`;
    expect(image.length).toBeGreaterThan(100 * 1024);
    const item = await menuItem({ image });
    expect(item.imageUrl).toMatch(new RegExp(`^/api/v1/menu/${item.id}/image\\?v=[a-f0-9]{64}$`));
    expect(item.imageData).toBeUndefined();
    expect(item.imageKey).toBeUndefined();
    expect(item.image).toBeUndefined();
    const photo = await withSession(http().get(item.imageUrl), staff)
      .expect(200)
      .expect('Content-Type', /image\/webp/);
    expect((await sharp(photo.body).metadata()).format).toBe('webp');
    await withSession(http().get(item.imageUrl), staff).set('If-None-Match', photo.headers.etag).expect(304);
    await http().get(item.imageUrl).expect(401);
    await http().get(item.imageUrl).set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`).expect(403);
    const customer = await playing();
    await withSession(http().get(item.imageUrl), customer.actor).expect(200);
    const audit = await db.auditLog.findFirstOrThrow({ where: { entityId: item.id } });
    expect(JSON.stringify(audit.afterRedacted)).not.toContain('imageData');
    expect(JSON.stringify(audit.afterRedacted)).not.toContain(image);
    const list = await get('/menu', customer.actor).expect(200);
    expect(list.body.find((i: { id: string }) => i.id === item.id).imageUrl).toBe(item.imageUrl);
    expect(JSON.stringify(list.body)).not.toContain('imageData');
  });

  it('preserves photos on normal edits, replaces with a new URL, rejects stale edits, removes explicitly and protects hidden photos', async () => {
    const png = async (color: string) =>
      `data:image/png;base64,${(
        await sharp({ create: { width: 20, height: 10, channels: 3, background: color } })
          .png()
          .toBuffer()
      ).toString('base64')}`;
    const initial = await menuItem({ image: await png('red') });
    const { id, imageUrl: _imageUrl, createdAt: _createdAt, updatedAt: _updatedAt, ...data } = initial;
    const edited = (await patch(`/menu/${id}`, staff, { ...data, name: 'Món có ảnh' }).expect(200)).body;
    expect(edited.imageUrl).toBe(initial.imageUrl);
    const replaced = (
      await patch(`/menu/${id}`, staff, {
        ...data,
        version: edited.version,
        image: await png('blue'),
      }).expect(200)
    ).body;
    expect(replaced.imageUrl).not.toBe(initial.imageUrl);
    await patch(`/menu/${id}`, staff, { ...data, image: null }).expect(409);
    const customer = await playing();
    const hidden = (
      await patch(`/menu/${id}`, staff, { ...data, version: replaced.version, active: false }).expect(200)
    ).body;
    await withSession(http().get(hidden.imageUrl), customer.actor).expect(404);
    await withSession(http().get(hidden.imageUrl), staff).expect(200);
    const removed = (
      await patch(`/menu/${id}`, staff, { ...data, version: hidden.version, image: null }).expect(200)
    ).body;
    expect(removed.imageUrl).toBeNull();
    await withSession(http().get(initial.imageUrl), staff).expect(404);
    expect((await db.menuItem.findUniqueOrThrow({ where: { id } })).imageData).toBeNull();
  });

  it('rejects malformed, spoofed, oversized and excessively large pixel images without changing the menu', async () => {
    const item = await menuItem();
    const { id, imageUrl: _imageUrl, createdAt: _createdAt, updatedAt: _updatedAt, ...data } = item;
    const huge = await sharp({ create: { width: 4096, height: 4096, channels: 3, background: 'white' } })
      .png()
      .toBuffer();
    for (const image of [
      'https://example.com/photo.png',
      '',
      'data:image/png;base64,bm90LWFuLWltYWdl',
      `data:image/png;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>').toString('base64')}`,
      `data:image/jpeg;base64,${Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64')}`,
      `data:image/png;base64,${huge.toString('base64')}`,
    ])
      await patch(`/menu/${id}`, staff, { ...data, image }).expect(422);
    await patch(`/menu/${id}`, staff, { ...data, image: 'x'.repeat(3 * 1024 * 1024) }).expect(413);
    const stored = await db.menuItem.findUniqueOrThrow({ where: { id } });
    expect(stored.version).toBe(0);
    expect(stored.imageData).toBeNull();
  });
});
