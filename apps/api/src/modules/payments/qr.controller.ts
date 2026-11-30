import { Body, Controller, Get, Headers, HttpCode, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { BankQrSettingsDto, ConfirmQrTransferDto, CreateQrTopUpDto, ListQrTransfersDto } from './qr.dto';
import { QrService } from './qr.service';

@Controller('qr-payments')
export class QrController {
  constructor(private readonly qr: QrService) {}

  @Get('banks')
  @RequirePermissions('payments.confirm')
  banks() {
    return this.qr.banks();
  }

  @Get('settings')
  @RequirePermissions('payments.confirm')
  settings(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    return this.qr.settings();
  }

  @Put('settings')
  @RequirePermissions('payments.settings.manage')
  save(@CurrentActor() a: UserActor, @Body() dto: BankQrSettingsDto) {
    return this.qr.saveSettings(a.id, dto);
  }

  @Post('top-ups/:customerId')
  @RequirePermissions('wallet.topup')
  async topUp(
    @CurrentActor() a: UserActor,
    @Param('customerId', UuidParam) id: string,
    @Body() dto: CreateQrTopUpDto,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const r = await this.qr.createTopUp(a.id, id, dto.amountVnd, key);
    if (r.replayed) res.setHeader('Idempotent-Replayed', 'true');
    return r.body;
  }

  @Post('payments/:paymentId')
  @RequirePermissions('payments.confirm')
  async session(
    @CurrentActor() a: UserActor,
    @Param('paymentId', UuidParam) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const r = await this.qr.createForPayment(a.id, id, key);
    if (r.replayed) res.setHeader('Idempotent-Replayed', 'true');
    return r.body;
  }

  @Get()
  @RequirePermissions('payments.confirm')
  list(@Query() q: ListQrTransfersDto) {
    return this.qr.list(q);
  }

  @Get(':id')
  @RequirePermissions('payments.confirm')
  get(@Param('id', UuidParam) id: string, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    return this.qr.get(id);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @RequirePermissions('payments.confirm')
  confirm(
    @CurrentActor() a: UserActor,
    @Param('id', UuidParam) id: string,
    @Body() dto: ConfirmQrTransferDto,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.qr.confirm(a.id, id, key, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @RequirePermissions('payments.confirm')
  cancel(@CurrentActor() a: UserActor, @Param('id', UuidParam) id: string) {
    return this.qr.cancel(a.id, id);
  }
}
