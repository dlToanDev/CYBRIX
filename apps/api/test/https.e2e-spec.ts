import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './helpers/app';

async function appWith(env: Record<string, string>): Promise<INestApplication> {
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  try {
    return await createTestApp();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

describe('SEC-09 HTTPS enforcement (e2e)', () => {
  describe('ENFORCE_HTTPS=true, TRUST_PROXY=1', () => {
    let app: INestApplication;
    beforeAll(async () => {
      app = await appWith({ ENFORCE_HTTPS: 'true', TRUST_PROXY: '1' });
    });
    afterAll(async () => app.close());

    it('GET qua HTTP (X-Forwarded-Proto: http) → 308 tới https://', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/health?x=1')
        .set('X-Forwarded-Proto', 'http')
        .set('Host', 'cyber.local')
        .expect(308);
      expect(res.headers.location).toBe('https://cyber.local/api/v1/health?x=1');
    });

    it('POST qua HTTP → 403 HTTPS_REQUIRED', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('X-Forwarded-Proto', 'http')
        .send({ username: 'a', password: 'b' })
        .expect(403);
      expect(res.body.error.code).toBe('HTTPS_REQUIRED');
    });

    it('X-Forwarded-Proto: https → bình thường và có Strict-Transport-Security', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health').set('X-Forwarded-Proto', 'https').expect(200);
      expect(res.headers['strict-transport-security']).toMatch(/max-age=\d+/);
    });
  });

  describe('ENFORCE_HTTPS=false', () => {
    let app: INestApplication;
    beforeAll(async () => {
      app = await appWith({ ENFORCE_HTTPS: 'false' });
    });
    afterAll(async () => app.close());

    it('HTTP không bị chặn và không gửi HSTS', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health').set('X-Forwarded-Proto', 'http').expect(200);
      expect(res.headers['strict-transport-security']).toBeUndefined();
    });
  });
});
