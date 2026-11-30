import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/pricing.module';
import { SessionsController } from './sessions.controller';
import { PaymentsController } from '../payments/payments.controller';
import { PaymentsService } from '../payments/payments.service';
import { SessionsService } from './sessions.service';
import { SettlementService } from './settlement.service';
import { QrController } from '../payments/qr.controller';
import { QrService } from '../payments/qr.service';
import { CustomerTopUpsController } from '../payments/customer-top-ups.controller';

@Module({
  imports: [PricingModule],
  controllers: [SessionsController, PaymentsController, QrController, CustomerTopUpsController],
  providers: [SessionsService, SettlementService, PaymentsService, QrService],
  exports: [SessionsService, SettlementService],
})
export class SessionsModule {}
