import { Controller, Get } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { FloorService } from './floor.service';

@Controller('floor-plan')
export class FloorController {
  constructor(private readonly floor: FloorService) {}

  @Get()
  @RequirePermissions('stations.read')
  get(@CurrentActor() actor: UserActor) {
    return this.floor.floorPlan(actor);
  }
}
