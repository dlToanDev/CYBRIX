import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import type { ServiceActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions, RequireScopes } from '../../common/decorators/require.decorator';
import { AutomationService } from './automation.service';
import { ListRunsDto, RecordRunDto } from './automation.dto';
@Controller('automation/runs')
export class AutomationController {
  constructor(private readonly service: AutomationService) {}
  @Post() @RequireScopes('automation:write') record(
    @CurrentActor() actor: ServiceActor,
    @Body() dto: RecordRunDto,
  ) {
    return this.service.record(actor.id, dto);
  }
  @Get() @RequirePermissions('automation.read') @RequireScopes('automation:write') list(
    @Query() q: ListRunsDto,
  ) {
    return this.service.list(q);
  }
}
