import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { CreateCustomerDto, ListCustomersDto, UpdateCustomerDto } from './customers.dto';
import { CustomersService } from './customers.service';

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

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

  @Post()
  @RequirePermissions('customers.manage')
  create(@CurrentActor() actor: UserActor, @Body() dto: CreateCustomerDto) {
    return this.customers.create(actor.id, dto);
  }

  @Patch(':id')
  @RequirePermissions('customers.manage')
  update(@Param('id', UuidParam) id: string, @Body() dto: UpdateCustomerDto) {
    return this.customers.update(id, dto);
  }
}
