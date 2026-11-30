import { AutomationModule } from './modules/automation/automation.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { VisionModule } from './modules/cameras/vision.module';
import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import type { Request, Response } from 'express';
import { ClsModule } from 'nestjs-cls';
import { AuthenticationGuard } from './common/guards/authentication.guard';
import { CsrfGuard } from './common/guards/csrf.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { InternalPingController } from './modules/health/internal-ping.controller';
import { PricingModule } from './modules/pricing/pricing.module';
import { ClockModule } from './common/clock';
import { FaultInjectorModule } from './common/testing/fault-injector';
import { IdempotencyModule } from './common/util/idempotency.module';
import { CustomersModule } from './modules/customers/customers.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { StreamModule } from './modules/stream/stream.module';
import { FloorModule } from './modules/floor/floor.module';
import { StationsModule } from './modules/stations/stations.module';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { requestIdFrom } from './common/request-id';
import { ConfigModule } from './config/config.module';
import { AuditModule } from './modules/audit/audit.module';
import { EventsModule } from './modules/events/events.module';
import { HealthController } from './modules/health/health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { ChatModule } from './modules/chat/chat.module';
import { OrdersModule } from './modules/orders/orders.module';
import { AnnouncementsModule } from './modules/announcements/announcements.module';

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
    ConfigModule,
    PrismaModule,
    EventsModule,
    AuditModule,
    AuthModule,
    UsersModule,
    StationsModule,
    PricingModule,
    ClockModule,
    FaultInjectorModule,
    IdempotencyModule,
    WalletModule,
    CustomersModule,
    StreamModule,
    SessionsModule,
    FloorModule,
    VisionModule,
    AutomationModule,
    AnalyticsModule,
    ChatModule,
    OrdersModule,
    AnnouncementsModule,
  ],
  controllers: [HealthController, InternalPingController],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: AuthenticationGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
