import { Controller, Get, Param, Query } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { ListTransactionsDto } from './transactions.dto';
import { TransactionsService } from './transactions.service';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}

  @Get()
  @RequirePermissions('transactions.read.any')
  list(@Query() q: ListTransactionsDto) {
    return this.transactions.list(q);
  }

  /** self.read: mọi vai trò; quyền theo đối tượng kiểm ở service. */
  @Get(':id')
  @RequirePermissions('self.read')
  get(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string) {
    return this.transactions.getFor(actor, id);
  }
}
