import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { Clock } from '../src/common/clock';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freshZone } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('Client simulator and scoped chat (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  let staff: Session;
  let admin: Session;
  let seq = 0;
  const password = 'Client_Play_Strong!2026';
  const http = () => request(app.getHttpServer());
  const post = (path: string, actor: Session, body: object = {}) =>
    withSession(http().post(`/api/v1${path}`), actor).send(body);
  const get = (path: string, actor: Session) => withSession(http().get(`/api/v1${path}`), actor);
  const send = (id: string, actor: Session, content = 'Em cần hỗ trợ máy', clientMessageId = randomUUID()) =>
    post(`/chat/sessions/${id}/messages`, actor, { content, clientMessageId });
  async function member(balance = 50_000) {
    seq += 1;
    const username = `chat_${Date.now()}_${seq}`;
    const r = await post('/customers', staff, {
      displayName: `Khách chat ${seq}`,
      citizenId: `${Date.now()}${seq}`.slice(-12),
      account: { username, password },
    }).expect(201);
    const actor = await loginAs(app, username, password);
    if (balance)
      await withSession(http().post(`/api/v1/wallets/${r.body.id}/top-ups`), staff)
        .set('Idempotency-Key', randomUUID())
        .send({ amountVnd: balance, method: 'CASH', cashReceivedConfirmed: true })
        .expect(201);
    return { actor, username, customerId: r.body.id };
  }
  async function playing() {
    const user = await member();
    const { station } = await freshZone(db);
    const connected = await post('/client/connect', user.actor, { stationCode: station.code }).expect(200);
    return { ...user, station, sessionId: connected.body.sessionId as string };
  }
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    await runSeed(db, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => app?.close());

  it('connect starts own funded session; replay does not create another and station list exposes no other identities', async () => {
    const u = await member();
    const { station } = await freshZone(db);
    const first = await post('/client/connect', u.actor, { stationCode: station.code }).expect(200);
    const second = await post('/client/connect', u.actor, { stationCode: station.code }).expect(200);
    expect(first.body).toMatchObject({
      online: true,
      attached: true,
      stationCode: station.code,
      source: 'BROWSER_CLIENT_SIMULATION',
    });
    expect(second.body.sessionId).toBe(first.body.sessionId);
    expect(await db.gamingSession.count({ where: { customerId: u.customerId, status: 'ACTIVE' } })).toBe(1);
    const s = await db.gamingSession.findUniqueOrThrow({ where: { id: first.body.sessionId } });
    expect(s.customerId).toBe(u.customerId);
    const stations = await get('/client/stations', u.actor).expect(200);
    expect(stations.body.find((x: { code: string }) => x.code === station.code)).toMatchObject({
      available: true,
    });
    expect(JSON.stringify(stations.body)).not.toContain('customerId');
    expect(await db.auditLog.count({ where: { entityId: s.id, action: 'SESSION_STARTED' } })).toBe(1);
  });

  it('rejects empty wallet, busy/maintenance station, forged customer id and privileged account', async () => {
    const empty = await member(0);
    const { station } = await freshZone(db);
    await post('/client/connect', empty.actor, { stationCode: station.code }).expect(409);
    await post('/client/connect', empty.actor, {
      stationCode: station.code,
      customerId: randomUUID(),
    }).expect(422);
    await post('/client/connect', staff, { stationCode: station.code }).expect(403);
    await post('/client/connect', admin, { stationCode: station.code }).expect(403);
    const u = await member();
    await db.station.update({ where: { id: station.id }, data: { maintenanceStatus: 'MAINTENANCE' } });
    await post('/client/connect', u.actor, { stationCode: station.code }).expect(409);
    const p = await playing();
    await post('/client/connect', u.actor, { stationCode: p.station.code }).expect(409);
  });

  it('same customer racing two station connects gets one session; duplicate live browser is refused', async () => {
    const u = await member();
    const a = await freshZone(db);
    const b = await freshZone(db);
    const results = await Promise.all([
      post('/client/connect', u.actor, { stationCode: a.station.code }),
      post('/client/connect', u.actor, { stationCode: b.station.code }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const winner = results.find((r) => r.status === 200)!;
    const otherLogin = await loginAs(app, u.username, password);
    await post('/client/connect', otherLogin, { stationCode: winner.body.stationCode }).expect(409);
    expect(await db.gamingSession.count({ where: { customerId: u.customerId, status: 'ACTIVE' } })).toBe(1);
  });

  it('two-way plain text messaging, persistent history, replay suppression, sender derived from login and no message body in audit', async () => {
    const p = await playing();
    const key = randomUUID();
    const text = '<img src=x onerror=alert(1)> hỗ trợ';
    const first = await send(p.sessionId, p.actor, text, key).expect(201);
    const replay = await send(p.sessionId, p.actor, text, key).expect(201);
    expect(replay.body.id).toBe(first.body.id);
    expect(first.body).toMatchObject({ senderKind: 'CUSTOMER', mine: true, content: text });
    await send(p.sessionId, p.actor, 'Nội dung khác', key).expect(422);
    await post(`/chat/sessions/${p.sessionId}/messages`, p.actor, {
      content: 'Giả nhân viên',
      clientMessageId: randomUUID(),
      senderKind: 'STAFF',
    }).expect(422);
    await send(p.sessionId, staff, 'Quầy đã nhận, em chờ một chút').expect(201);
    const history = await get(`/chat/sessions/${p.sessionId}/messages`, p.actor).expect(200);
    expect(history.body.items).toHaveLength(2);
    expect(history.body.items[1]).toMatchObject({ senderKind: 'STAFF', mine: false, senderName: 'staff1' });
    expect(history.body.conversation).toMatchObject({ online: true, canSend: true });
    const event = await db.systemEvent.findFirstOrThrow({
      where: { eventType: 'CHAT_MESSAGE_SENT', entityId: p.sessionId },
    });
    expect(JSON.stringify(event.metadata)).not.toContain(text);
    expect(await db.chatMessage.count({ where: { sessionId: p.sessionId } })).toBe(2);
  });

  it('parallel retry inserts one message and one audit record', async () => {
    const p = await playing();
    const key = randomUUID();
    const results = await Promise.all([
      send(p.sessionId, p.actor, 'Một tin thôi', key),
      send(p.sessionId, p.actor, 'Một tin thôi', key),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(await db.chatMessage.count({ where: { sessionId: p.sessionId } })).toBe(1);
    expect(await db.auditLog.count({ where: { entityId: p.sessionId, action: 'CHAT_MESSAGE_SENT' } })).toBe(
      1,
    );
  });

  it('IDOR: other customers cannot list/read/send/mark another conversation, guess cursor, or post from another browser', async () => {
    const a = await playing();
    const b = await playing();
    const msg = await send(a.sessionId, staff).expect(201);
    await get(`/chat/sessions/${a.sessionId}/messages`, b.actor).expect(404);
    await send(a.sessionId, b.actor).expect(404);
    await post(`/chat/sessions/${a.sessionId}/read`, b.actor, { messageId: msg.body.id }).expect(404);
    await get(`/chat/sessions/${b.sessionId}/messages?before=${msg.body.id}`, b.actor).expect(404);
    const inbox = await get('/chat/conversations', b.actor).expect(200);
    expect(inbox.body.items.every((c: { sessionId: string }) => c.sessionId !== a.sessionId)).toBe(true);
    const unread = await get('/chat/unread-count', b.actor).expect(200);
    expect(unread.body.count).toBe(0);
    const portal = await loginAs(app, a.username, password);
    await get(`/chat/sessions/${a.sessionId}/messages`, portal).expect(200);
    await send(a.sessionId, portal).expect(403);
  });

  it('requires authentication and CSRF; service token cannot access chat; rejects blank/oversized messages', async () => {
    const p = await playing();
    await http().get('/api/v1/chat/conversations').expect(401);
    await http()
      .get('/api/v1/chat/conversations')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .expect(403);
    await http()
      .post(`/api/v1/chat/sessions/${p.sessionId}/messages`)
      .set('Cookie', p.actor.cookies)
      .send({ content: 'Hello', clientMessageId: randomUUID() })
      .expect(403);
    await send(p.sessionId, p.actor, '  ').expect(422);
    await send(p.sessionId, p.actor, 'a'.repeat(2001)).expect(422);
  });

  it('read marker only covers displayed messages, never moves backward and isolates staff read receipts', async () => {
    const p = await playing();
    const a = await send(p.sessionId, p.actor, 'Tin 1');
    const b = await send(p.sessionId, p.actor, 'Tin 2');
    const inbox = async (actor: Session) =>
      (await get('/chat/conversations', actor)).body.items.find(
        (x: { sessionId: string }) => x.sessionId === p.sessionId,
      );
    expect((await inbox(staff)).unreadCount).toBe(2);
    await post(`/chat/sessions/${p.sessionId}/read`, staff, { messageId: a.body.id }).expect(200);
    expect((await inbox(staff)).unreadCount).toBe(1);
    await post(`/chat/sessions/${p.sessionId}/read`, staff, { messageId: b.body.id }).expect(200);
    await post(`/chat/sessions/${p.sessionId}/read`, staff, { messageId: a.body.id }).expect(200);
    expect((await inbox(staff)).unreadCount).toBe(0);
    expect((await inbox(admin)).unreadCount).toBe(2);
  });

  it('paginates history without duplicates and enforces 30 messages per sender per conversation per minute', async () => {
    const p = await playing();
    for (let i = 0; i < 30; i++) await send(p.sessionId, p.actor, `Tin ${i}`).expect(201);
    await send(p.sessionId, p.actor).expect(429);
    const latest = await get(`/chat/sessions/${p.sessionId}/messages?limit=20`, staff).expect(200);
    expect(latest.body.hasMore).toBe(true);
    expect(latest.body.items).toHaveLength(20);
    const older = await get(
      `/chat/sessions/${p.sessionId}/messages?limit=20&before=${latest.body.items[0].id}`,
      staff,
    ).expect(200);
    expect(older.body.hasMore).toBe(false);
    expect(older.body.items).toHaveLength(10);
    const ids = [...latest.body.items, ...older.body.items].map((m: { id: string }) => m.id);
    expect(new Set(ids).size).toBe(30);
  });

  it('disconnect/stale heartbeat blocks both sides, keeps billing active and history, and reconnect restores chat', async () => {
    const p = await playing();
    await send(p.sessionId, staff).expect(201);
    await post('/client/disconnect', p.actor).expect(200);
    await send(p.sessionId, p.actor).expect(409);
    await send(p.sessionId, staff).expect(409);
    expect((await db.gamingSession.findUniqueOrThrow({ where: { id: p.sessionId } })).status).toBe('ACTIVE');
    await get(`/chat/sessions/${p.sessionId}/messages`, p.actor).expect(200);
    await post('/client/connect', p.actor, { stationCode: p.station.code }).expect(200);
    await send(p.sessionId, p.actor).expect(201);
    const now = Date.now();
    jest.spyOn(app.get(Clock), 'now').mockReturnValue(new Date(now + 46_000));
    await send(p.sessionId, staff).expect(409);
    const history = await get(`/chat/sessions/${p.sessionId}/messages`, staff).expect(200);
    expect(history.body.conversation.online).toBe(false);
    jest.restoreAllMocks();
    await post('/client/heartbeat', p.actor).expect(200);
    await send(p.sessionId, staff).expect(201);
  });

  it('account lock revokes client presence immediately and refuses subsequent send/heartbeat', async () => {
    const p = await playing();
    await post(`/customers/${p.customerId}/account/lock`, staff).expect(200);
    await post('/client/heartbeat', p.actor).expect(401);
    await send(p.sessionId, p.actor).expect(401);
    await send(p.sessionId, staff).expect(409);
    const history = await get(`/chat/sessions/${p.sessionId}/messages`, staff).expect(200);
    expect(history.body.conversation.online).toBe(false);
  });

  it('customer ends only own session, wallet settlement is idempotent, history survives and no new messages after end', async () => {
    const p = await playing();
    await send(p.sessionId, staff).expect(201);
    await db.gamingSession.update({
      where: { id: p.sessionId },
      data: { startedAt: new Date(Date.now() - 3600_000) },
    });
    const key = randomUUID();
    const end = () =>
      withSession(http().post('/api/v1/client/end'), p.actor).set('Idempotency-Key', key).send({});
    const result = await end().expect(200);
    await end().expect(200);
    expect(result.body).toMatchObject({ paymentStatus: 'CONFIRMED', totalAmountVnd: 10_000 });
    expect(
      await db.walletTransaction.count({ where: { referenceId: p.sessionId, type: 'SESSION_CHARGE' } }),
    ).toBe(1);
    await send(p.sessionId, staff).expect(409);
    await send(p.sessionId, p.actor).expect(409);
    const history = await get(`/chat/sessions/${p.sessionId}/messages`, p.actor).expect(200);
    expect(history.body.items).toHaveLength(1);
    expect(history.body.conversation.canSend).toBe(false);
    jest.spyOn(app.get(Clock), 'now').mockReturnValue(new Date(Date.now() + 120_000));
    const stopped = await get('/client/current', p.actor).expect(200);
    expect(stopped.body.activeSeconds).toBe(result.body.activeSeconds);
    jest.restoreAllMocks();
    const newZone = await freshZone(db);
    await post('/client/connect', p.actor, { stationCode: newZone.station.code }).expect(200);
  });
});
