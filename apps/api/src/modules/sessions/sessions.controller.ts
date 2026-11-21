import { Body, Controller, Get, Headers, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { sendIdempotent } from '../../common/util/idempotent-response';
import { ListSessionsDto, StartSessionDto } from './sessions.dto';
import { SessionsService } from './sessions.service';

@Controller('gaming-sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Post()
  @RequirePermissions('sessions.operate')
  async start(
    @CurrentActor() actor: UserActor,
    @Headers('idempotency-key') key: string | undefined,
    @Body() dto: StartSessionDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return sendIdempotent(res, await this.sessions.start(actor.id, dto, key || undefined));
  }

  @Get()
  @RequirePermissions('sessions.read')
  list(@Query() q: ListSessionsDto) {
    return this.sessions.list(q);
  }

  @Get(':id')
  @RequirePermissions('sessions.read')
  get(@Param('id', UuidParam) id: string) {
    return this.sessions.get(id);
  }
}
