import { Body, Controller, Get, INestApplication, Post } from '@nestjs/common';
import { IsInt, Min } from 'class-validator';
import request from 'supertest';
import { Public } from '../src/common/decorators/public.decorator';
import { createTestApp } from './helpers/app';

class SampleDto {
  @IsInt()
  @Min(1)
  amount!: number;
}

/** Controller chỉ tồn tại trong test để kích hoạt lỗi nội bộ và validation. */
@Public()
@Controller('__test')
class FaultController {
  @Get('boom')
  boom(): never {
    throw new Error('secret internal failure at /srv/app/src/x.ts');
  }

  @Post('validate')
  validate(@Body() body: SampleDto) {
    return body;
  }
}

describe('Error handling (e2e)', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp({ controllers: [FaultController] });
  });
  afterAll(async () => app.close());

  it('route không tồn tại → 404 với error.code NOT_FOUND và requestId', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/khong-ton-tai').expect(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', requestId: expect.stringMatching(/^req_/) });
  });

  it('lỗi nội bộ → 500 INTERNAL, body không có stack hay đường dẫn file', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/__test/boom').expect(500);
    expect(res.body.error.code).toBe('INTERNAL');
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/at \w+ \(|\/src\/|secret internal/);
    expect(res.body).not.toHaveProperty('stack');
  });

  it('DTO không hợp lệ → 422 VALIDATION_FAILED có details', async () => {
    const res = await request(app.getHttpServer()).post('/api/v1/__test/validate').send({ amount: 1.5 }).expect(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it('field lạ (không whitelist) → 422', async () => {
    await request(app.getHttpServer()).post('/api/v1/__test/validate').send({ amount: 2, role: 'ADMIN' }).expect(422);
  });

  it('JSON hỏng → 400 BAD_REQUEST', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test/validate')
      .set('Content-Type', 'application/json')
      .send('{"amount":')
      .expect(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('echo X-Request-Id hợp lệ mà client gửi', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').set('X-Request-Id', 'req_client-123');
    expect(res.headers['x-request-id']).toBe('req_client-123');
  });

  it('sinh X-Request-Id mới dạng req_ khi thiếu hoặc không hợp lệ', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').set('X-Request-Id', 'bad id <script>');
    expect(res.headers['x-request-id']).toMatch(/^req_[0-9A-Z]{26}$/);
  });
});
