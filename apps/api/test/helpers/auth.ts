import { INestApplication } from '@nestjs/common';
import request from 'supertest';

export interface Session {
  cookies: string[];
  csrf: string;
}

/** Đăng nhập qua HTTP và trả cookie + CSRF token để dùng cho request tiếp theo. */
export async function loginAs(app: INestApplication, username: string, password: string): Promise<Session> {
  const res = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ username, password });
  if (res.status !== 200) throw new Error(`login ${username} failed: ${res.status} ${JSON.stringify(res.body)}`);
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const csrf = cookies.find((c) => c.startsWith('cg_csrf='))?.split(';')[0].split('=')[1] ?? '';
  return { cookies: cookies.map((c) => c.split(';')[0]), csrf };
}

/** Gắn cookie + CSRF vào request supertest. */
export function withSession<T extends request.Test>(req: T, s: Session): T {
  return req.set('Cookie', s.cookies).set('X-CSRF-Token', s.csrf);
}
