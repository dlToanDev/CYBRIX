import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ClsModule } from 'nestjs-cls';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { requestIdFrom } from './common/request-id';
import { ENV, loadEnv } from './config/env';
import { AuditModule } from './modules/audit/audit.module';
import { EventsModule } from './modules/events/events.module';
import { HealthController } from './modules/health/health.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: (req: Request) => requestIdFrom(req),
        setup: (cls, req: Request, res: Response) => {
          res.setHeader('X-Request-Id', cls.getId());
          cls.set('ip', req.ip);
        },
      },
    }),
    PrismaModule,
    EventsModule,
    AuditModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
  exports: [ENV],
})
export class AppModule {}
