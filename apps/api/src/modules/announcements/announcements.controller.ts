import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import {
  AnnouncementVersionDto,
  SaveAnnouncementDto,
  ToggleAnnouncementDto,
  UpdateAnnouncementDto,
} from './announcements.dto';
import { AnnouncementsService } from './announcements.service';

@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly service: AnnouncementsService) {}

  @Get()
  @RequirePermissions('announcements.manage')
  list() {
    return this.service.list();
  }

  @Post()
  @RequirePermissions('announcements.manage')
  create(@CurrentActor() actor: UserActor, @Body() dto: SaveAnnouncementDto) {
    return this.service.create(actor, dto);
  }

  @Put(':id')
  @RequirePermissions('announcements.manage')
  update(
    @CurrentActor() actor: UserActor,
    @Param('id', UuidParam) id: string,
    @Body() dto: UpdateAnnouncementDto,
  ) {
    return this.service.update(actor, id, dto);
  }

  @Patch(':id/enabled')
  @RequirePermissions('announcements.manage')
  toggle(
    @CurrentActor() actor: UserActor,
    @Param('id', UuidParam) id: string,
    @Body() dto: ToggleAnnouncementDto,
  ) {
    return this.service.update(actor, id, dto);
  }

  @Get('active')
  @RequirePermissions('self.read')
  active(@CurrentActor() actor: UserActor) {
    return this.service.active(actor);
  }

  @Post(':id/dismiss')
  @HttpCode(200)
  @RequirePermissions('self.read')
  dismiss(
    @CurrentActor() actor: UserActor,
    @Param('id', UuidParam) id: string,
    @Body() dto: AnnouncementVersionDto,
  ) {
    return this.service.dismiss(actor, id, dto.version);
  }
}
