import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { Express, NextFunction, Request, Response } from 'express';
import { json } from 'express';
import helmet from 'helmet';
import { httpsOnly } from './common/https.middleware';
import { createValidationPipe } from './common/validation';
import { ENV, Env } from './config/env';

/** Cấu hình dùng chung cho main.ts và e2e test. */
export function configureApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);
  const express = app.getHttpAdapter().getInstance() as Express;
  express.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) express.set('trust proxy', env.TRUST_PROXY);

  app.setGlobalPrefix('api/v1');
  if (env.ENFORCE_HTTPS) app.use(httpsOnly(env.PUBLIC_BASE_URL));
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], frameAncestors: ["'none'"] } },
      // HSTS chỉ có ý nghĩa khi thực sự phục vụ qua HTTPS
      strictTransportSecurity: env.ENFORCE_HTTPS ? { maxAge: 15552000, includeSubDomains: true } : false,
    }),
  );
  app.use(cookieParser());
  // Only menu writes accept base64 photos; all other APIs retain Nest's default JSON limit.
  const parseMenuJson = json({ limit: '3mb' });
  // Wrap the scoped parser so Nest still registers its default parser for every other route.
  app.use('/api/v1/menu', (req: Request, res: Response, next: NextFunction) => parseMenuJson(req, res, next));
  const allow = new Set(
    env.CORS_ORIGINS.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  );
  app.enableCors({
    origin: (origin, cb) => cb(null, origin !== undefined && allow.has(origin)),
    credentials: true,
    exposedHeaders: ['X-Request-Id'],
  });
  app.useGlobalPipes(createValidationPipe());
}
