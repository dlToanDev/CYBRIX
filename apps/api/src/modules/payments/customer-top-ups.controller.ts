import { Body, Controller, Get, Header, Headers, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { CreateQrTopUpDto, ListQrTransfersDto } from './qr.dto';
import { QrService } from './qr.service';

/** Member identity always comes from the authenticated session, never the request body. */
@Controller('me/top-ups')
@RequirePermissions('self.read')
export class CustomerTopUpsController {
  constructor(private readonly qr: QrService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentActor() actor: UserActor, @Query() query: ListQrTransfersDto) {
    return this.qr.ownTopUps(actor, query);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @CurrentActor() actor: UserActor,
    @Body() dto: CreateQrTopUpDto,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.qr.createOwnTopUp(actor, dto.amountVnd, key);
    if (result.replayed) response.setHeader('Idempotent-Replayed', 'true');
    return result.body;
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  get(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string) {
    return this.qr.ownTopUp(actor, id);
  }
}
