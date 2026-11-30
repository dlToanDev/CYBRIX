import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { RequirePermissions } from '../../common/decorators/require.decorator';
import { UuidParam } from '../../common/pipes';
import {
  ConfirmOrderCashDto,
  CreateOrderDto,
  MenuQueryDto,
  OrderQueryDto,
  OrderStatusDto,
  SaveMenuItemDto,
  UpdateMenuItemDto,
} from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('menu')
@RequirePermissions()
export class MenuController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@CurrentActor() a: UserActor, @Query() q: MenuQueryDto) {
    return this.orders.menu(a, q.includeInactive === 'true');
  }

  @Get(':id/image')
  async image(
    @CurrentActor() a: UserActor,
    @Param('id', UuidParam) id: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const image = await this.orders.image(a, id);
    res.set({ 'Cache-Control': 'private, no-cache', ETag: image.etag, 'Content-Type': 'image/webp' });
    if (req.headers['if-none-match'] === image.etag) {
      res.status(304).end();
      return;
    }
    res.send(image.data);
  }

  @Post()
  @RequirePermissions('menu.manage')
  create(@CurrentActor() a: UserActor, @Body() data: SaveMenuItemDto) {
    return this.orders.saveMenu(a, data);
  }

  @Patch(':id')
  @RequirePermissions('menu.manage')
  update(@CurrentActor() a: UserActor, @Param('id', UuidParam) id: string, @Body() data: UpdateMenuItemDto) {
    return this.orders.saveMenu(a, data, id);
  }
}

@Controller('orders')
@RequirePermissions()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@CurrentActor() a: UserActor, @Query() q: OrderQueryDto) {
    return this.orders.list(a, q);
  }

  @Get('pending-count')
  @RequirePermissions('orders.manage')
  pendingCount() {
    return this.orders.pendingCount();
  }

  @Get(':id')
  get(@CurrentActor() a: UserActor, @Param('id', UuidParam) id: string) {
    return this.orders.get(a, id);
  }

  @Post()
  @RequirePermissions('self.read')
  create(
    @CurrentActor() a: UserActor,
    @Headers('idempotency-key') key: string | undefined,
    @Body() data: CreateOrderDto,
  ) {
    return this.orders.create(a, key, data);
  }

  @Patch(':id/status')
  status(@CurrentActor() a: UserActor, @Param('id', UuidParam) id: string, @Body() data: OrderStatusDto) {
    return this.orders.changeStatus(a, id, data);
  }

  @Post(':id/confirm-cash')
  @HttpCode(200)
  @RequirePermissions('orders.manage', 'payments.confirm')
  cash(
    @CurrentActor() a: UserActor,
    @Param('id', UuidParam) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() _data: ConfirmOrderCashDto,
  ) {
    return this.orders.confirmCash(a, id, key);
  }
}
