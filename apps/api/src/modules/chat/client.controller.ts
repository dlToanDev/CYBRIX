import { Body, Controller, Get, Header, Headers, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { ConnectClientDto } from './chat.dto';
import { ClientService } from './client.service';

@Controller('client')
@RequirePermissions('self.read')
export class ClientController {
  constructor(private readonly client: ClientService) {}
  @Get('room')
  @Public()
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  @Throttle({ login: { limit: 120, ttl: 60_000 } })
  room() {
    return this.client.room();
  }
  @Get('room/current')
  personalRoom(@CurrentActor() actor: UserActor) {
    return this.client.room(actor);
  }
  @Get('stations') stations(@CurrentActor() a: UserActor) {
    return this.client.stations(a);
  }
  @Get('current') current(@CurrentActor() a: UserActor) {
    return this.client.current(a);
  }
  @Post('connect')
  @HttpCode(200)
  connect(@CurrentActor() a: UserActor, @Body() dto: ConnectClientDto) {
    return this.client.connect(a, dto.stationCode);
  }
  @Post('heartbeat')
  @HttpCode(200)
  heartbeat(@CurrentActor() a: UserActor) {
    return this.client.heartbeat(a);
  }
  @Post('disconnect')
  @HttpCode(200)
  disconnect(@CurrentActor() a: UserActor) {
    return this.client.disconnect(a);
  }
  @Post('end')
  @HttpCode(200)
  async end(
    @CurrentActor() a: UserActor,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const r = await this.client.end(a, key);
    if (r.replayed) res.setHeader('Idempotent-Replayed', 'true');
    return r.body;
  }
}
