import { Module } from '@nestjs/common';
import { DashboardController } from '../dashboard/dashboard.controller';
import { StreamController } from '../stream/stream.controller';
import { FloorController } from './floor.controller';
import { FloorService } from './floor.service';

@Module({ controllers: [FloorController, DashboardController, StreamController], providers: [FloorService] })
export class FloorModule {}
