import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { Express } from 'express';
import helmet from 'helmet';
import { createValidationPipe } from './common/validation';
import { ENV, Env } from './config/env';

/** Cấu hình dùng chung cho main.ts và e2e test. */
export function configureApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);
  const express = app.getHttpAdapter().getInstance() as Express;
  express.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) express.set('trust proxy', env.TRUST_PROXY);

  app.setGlobalPrefix('api/v1');
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], frameAncestors: ["'none'"] } },
    }),
  );
  app.use(cookieParser());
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
