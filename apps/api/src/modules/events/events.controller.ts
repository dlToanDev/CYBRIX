import { Controller, Get, Query } from '@nestjs/common';
import { SystemEvent } from '@prisma/client';
import { RequirePermissions, RequireScopes } from '../../common/decorators/require.decorator';
import { ListEventsDto } from './events.dto';
import { EventsService } from './events.service';

const toDto = (e: SystemEvent) => ({ ...e, id: e.id.toString() });

@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @RequirePermissions('events.read')
  @RequireScopes('events:read')
  async list(@Query() q: ListEventsDto) {
    const page = await this.events.list(q);
    return { items: page.items.map(toDto), nextCursor: page.nextCursor };
  }
}
