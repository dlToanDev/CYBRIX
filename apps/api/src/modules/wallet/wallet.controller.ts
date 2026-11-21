import { Body, Controller, Headers, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { sendIdempotent } from '../../common/util/idempotent-response';
import { TopUpDto } from './wallet.dto';
import { WalletService } from './wallet.service';

@Controller('wallets')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  @Post(':customerId/top-ups')
  @RequirePermissions('wallet.topup')
  async topUp(
    @CurrentActor() actor: UserActor,
    @Param('customerId', UuidParam) customerId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() dto: TopUpDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return sendIdempotent(res, await this.wallet.topUp(actor.id, customerId, key, dto));
  }
}
