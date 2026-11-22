import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { CamerasService } from './cameras.service';
import { CreateCameraDto, ListRegionsDto, RegionDto, UpdateCameraDto } from './cameras.dto';
@Controller('cameras')
@RequirePermissions('cameras.manage')
export class CamerasController {
  constructor(private readonly service: CamerasService) {}
  @Get() list() {
    return this.service.list();
  }
  @Post() create(@CurrentActor() actor: UserActor, @Body() dto: CreateCameraDto) {
    return this.service.create(actor.id, dto);
  }
  @Patch(':id') update(
    @CurrentActor() actor: UserActor,
    @Param('id', UuidParam) id: string,
    @Body() dto: UpdateCameraDto,
  ) {
    return this.service.update(actor.id, id, dto);
  }
}
@Controller('camera-seat-regions')
@RequirePermissions('cameras.manage')
export class CameraRegionsController {
  constructor(private readonly service: CamerasService) {}
  @Get() list(@Query() q: ListRegionsDto) {
    return this.service.regions(q.cameraId);
  }
  @Put() put(@CurrentActor() actor: UserActor, @Body() dto: RegionDto) {
    return this.service.setRegion(actor.id, dto);
  }
}
@Controller('seat-states')
export class SeatStatesController {
  constructor(private readonly service: CamerasService) {}
  @Get() @RequirePermissions('seats.read') list() {
    return this.service.states();
  }
}
