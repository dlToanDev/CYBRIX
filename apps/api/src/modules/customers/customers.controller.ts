import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import {
  CreateCustomerAccountDto,
  CreateCustomerDto,
  ListCustomersDto,
  UpdateCustomerDto,
  ResetCustomerPasswordDto,
} from './customers.dto';
import { CustomersService } from './customers.service';
import { CustomerAccountsService } from './customer-accounts.service';

@Controller('customers')
export class CustomersController {
  constructor(
    private readonly customers: CustomersService,
    private readonly accounts: CustomerAccountsService,
  ) {}

  @Get()
  @RequirePermissions('customers.read')
  list(@Query() q: ListCustomersDto) {
    return this.customers.list(q.q || undefined, q.page, q.limit);
  }

  @Get(':id')
  @RequirePermissions('customers.read')
  get(@Param('id', UuidParam) id: string) {
    return this.customers.get(id);
  }

  @Get(':id/identity')
  @RequirePermissions('customers.manage')
  @Header('Cache-Control', 'no-store')
  identity(@Param('id', UuidParam) id: string) {
    return this.customers.getIdentity(id);
  }

  @Post()
  @RequirePermissions('customers.manage')
  create(@CurrentActor() actor: UserActor, @Body() dto: CreateCustomerDto) {
    return this.customers.create(actor.id, dto);
  }

  @Patch(':id')
  @RequirePermissions('customers.manage')
  update(
    @CurrentActor() actor: UserActor,
    @Param('id', UuidParam) id: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customers.update(actor.id, id, dto);
  }

  @Post(':id/account')
  @RequirePermissions('customers.manage')
  createAccount(
    @CurrentActor() actor: UserActor,
    @Param('id', UuidParam) id: string,
    @Body() dto: CreateCustomerAccountDto,
  ) {
    return this.customers.createAccount(actor.id, id, dto);
  }

  @Get(':id/account')
  @RequirePermissions('customers.read')
  @Header('Cache-Control', 'no-store')
  account(@Param('id', UuidParam) id: string) {
    return this.accounts.get(id);
  }

  @Post(':id/account/reset-password')
  @HttpCode(200)
  @RequirePermissions('customers.manage')
  resetPassword(
    @CurrentActor() actor: UserActor,
    @Param('id', UuidParam) id: string,
    @Body() dto: ResetCustomerPasswordDto,
  ) {
    return this.accounts.resetPassword(actor.id, id, dto.newPassword);
  }

  @Post(':id/account/lock')
  @HttpCode(200)
  @RequirePermissions('customers.manage')
  lockAccount(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string) {
    return this.accounts.setLocked(actor.id, id, true);
  }

  @Post(':id/account/unlock')
  @HttpCode(200)
  @RequirePermissions('customers.manage')
  unlockAccount(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string) {
    return this.accounts.setLocked(actor.id, id, false);
  }
}
