import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './helpers/app';

describe('Login rate limit (e2e)', () => {
  let app: INestApplication;
  const saved = process.env.LOGIN_RATE_LIMIT_PER_MINUTE;

  beforeAll(async () => {
    process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10';
    app = await createTestApp();
  });
  afterAll(async () => {
    process.env.LOGIN_RATE_LIMIT_PER_MINUTE = saved;
    await app.close();
  });

  it('SEC-05: > 10 request/phút cùng IP → 429 RATE_LIMITED', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const r = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ username: 'nobody', password: 'wrong-password' });
      statuses.push(r.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('rate limit chỉ áp cho login: /health vẫn 200', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
  });
});
