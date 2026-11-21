import { Controller, Get } from '@nestjs/common';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { FloorService } from './floor.service';

@Controller('floor-plan')
export class FloorController {
  constructor(private readonly floor: FloorService) {}

  @Get()
  @RequirePermissions('stations.read')
  get() {
    return this.floor.floorPlan();
  }
}
