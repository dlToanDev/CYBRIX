import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
import { CustomerAccountsService } from './customer-accounts.service';

@Module({
  controllers: [CustomersController],
  providers: [CustomersService, CustomerAccountsService],
  exports: [CustomersService],
})
export class CustomersModule {}
