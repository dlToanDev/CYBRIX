import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { ConfirmPaymentDto, ListPaymentsDto } from './payments.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  @RequirePermissions('sessions.read')
  list(@Query() q: ListPaymentsDto) {
    return this.payments.list(q);
  }

  @Get(':id')
  @RequirePermissions('sessions.read')
  get(@Param('id', UuidParam) id: string) {
    return this.payments.get(id);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @RequirePermissions('payments.confirm')
  async confirm(
    @CurrentActor() actor: UserActor,
    @Param('id', UuidParam) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() _dto: ConfirmPaymentDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const r = await this.payments.confirm(actor.id, id, key);
    if (r.replayed) res.setHeader('Idempotent-Replayed', 'true');
    return r.body;
  }
}
