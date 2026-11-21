import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/pricing.module';
import { SessionsController } from './sessions.controller';
import { PaymentsController } from '../payments/payments.controller';
import { PaymentsService } from '../payments/payments.service';
import { SessionsService } from './sessions.service';
import { SettlementService } from './settlement.service';

@Module({ imports: [PricingModule], controllers: [SessionsController, PaymentsController], providers: [SessionsService, SettlementService, PaymentsService], exports: [SessionsService] })
export class SessionsModule {}
