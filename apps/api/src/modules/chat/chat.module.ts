import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/pricing.module';
import { SessionsModule } from '../sessions/sessions.module';
import { ChatBus } from './chat-bus.service';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ClientController } from './client.controller';
import { ClientService } from './client.service';

@Module({
  imports: [PricingModule, SessionsModule],
  controllers: [ChatController, ClientController],
  providers: [ChatBus, ChatService, ClientService],
  exports: [ClientService],
})
export class ChatModule {}
