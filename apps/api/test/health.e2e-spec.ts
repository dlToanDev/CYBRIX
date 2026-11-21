import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './helpers/app';

describe('Health (e2e)', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => app.close());

  it('GET /api/v1/health → 200 {status:"ok", db:"up"} và không chứa DATABASE_URL', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up', version: expect.any(String) });
    expect(JSON.stringify(res.body)).not.toMatch(/postgres(ql)?:\/\//);
  });

  it('response có header bảo mật helmet: nosniff và CSP default-src self', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('CORS: Origin trong allowlist được phép kèm credentials', async () => {
    const origin = (process.env.CORS_ORIGINS ?? '').split(',')[0];
    const res = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', origin);
    expect(res.headers['access-control-allow-origin']).toBe(origin);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('CORS: Origin ngoài allowlist không nhận Access-Control-Allow-Origin', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
