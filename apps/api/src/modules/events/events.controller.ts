import { Controller, Get, Query } from '@nestjs/common';
import { SystemEvent } from '@prisma/client';
import type { Actor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions, RequireScopes } from '../../common/decorators/require.decorator';
import { ListEventsDto } from './events.dto';
import { EventsService } from './events.service';

export const EVENTS_SETTLE_MS = 10_000;

const toDto = (e: SystemEvent) => ({ ...e, id: e.id.toString() });

@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @RequirePermissions('events.read')
  @RequireScopes('events:read')
  async list(@CurrentActor() actor: Actor, @Query() q: ListEventsDto) {
    // Consumer máy (worker/analytics) đọc tuần tự bằng cursor: chỉ trả event đã "lắng" (cũ hơn horizon) để
    // transaction ghi event sớm nhưng commit muộn (≤ timeout tx 5 s) không bị cursor vượt qua và bỏ sót.
    if (actor.kind === 'service') {
      const horizon = new Date(Date.now() - EVENTS_SETTLE_MS);
      q.to = q.to && q.to < horizon ? q.to : horizon;
    }
    const page = await this.events.list(q);
    return { items: page.items.map(toDto), nextCursor: page.nextCursor };
  }
}
