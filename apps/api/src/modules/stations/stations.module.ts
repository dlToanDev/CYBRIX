import { Module } from '@nestjs/common';
import { ZonesController } from '../zones/zones.controller';
import { StationsController } from './stations.controller';
import { StationsService } from './stations.service';

@Module({ controllers: [ZonesController, StationsController], providers: [StationsService], exports: [StationsService] })
export class StationsModule {}
