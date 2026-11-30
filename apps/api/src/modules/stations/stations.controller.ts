import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import { AssignSeatDto, BulkCreateStationsDto, CreateStationDto, ListStationsDto, MaintenanceDto, UpdateStationDto } from './stations.dto';
import { StationsService } from './stations.service';

@Controller('stations')
export class StationsController {
  constructor(private readonly stations: StationsService) {}

  @Get()
  @RequirePermissions('stations.read')
  list(@Query() q: ListStationsDto) {
    return this.stations.list(q.zoneId);
  }

  @Get(':id')
  @RequirePermissions('stations.read')
  get(@Param('id', UuidParam) id: string) {
    return this.stations.get(id);
  }

  @Post()
  @RequirePermissions('stations.manage')
  create(@CurrentActor() actor: UserActor, @Body() dto: CreateStationDto) {
    return this.stations.create(actor.id, dto);
  }

  @Post('bulk')
  @RequirePermissions('stations.manage')
  createBulk(@CurrentActor() actor: UserActor, @Body() dto: BulkCreateStationsDto) {
    return this.stations.createBulk(actor.id, dto);
  }

  @Patch(':id')
  @RequirePermissions('stations.manage')
  update(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string, @Body() dto: UpdateStationDto) {
    return this.stations.update(actor.id, id, dto);
  }

  @Put(':id/seat')
  @RequirePermissions('stations.manage')
  assignSeat(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string, @Body() dto: AssignSeatDto) {
    return this.stations.assignSeat(actor.id, id, dto.seatId ?? null);
  }

  @Post(':id/maintenance')
  @HttpCode(200)
  @RequirePermissions('stations.maintenance')
  maintenance(@CurrentActor() actor: UserActor, @Param('id', UuidParam) id: string, @Body() dto: MaintenanceDto) {
    return this.stations.setMaintenance(actor.id, id, dto.status, dto.reason);
  }
}
