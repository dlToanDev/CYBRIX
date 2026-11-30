import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module';
import { MenuController, OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [ChatModule],
  controllers: [MenuController, OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
