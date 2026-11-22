import { Module } from '@nestjs/common';
import { AlertsService } from '../alerts/alerts.service';
import { SeatObservationsService } from '../seat-observations/seat-observations.service';
import { SeatObservationsController } from '../seat-observations/seat-observations.controller';
import { SeatMonitorService } from '../seat-monitor/seat-monitor.service';
import { StreamModule } from '../stream/stream.module';
import { CamerasService } from './cameras.service';
import { CamerasController, CameraRegionsController, SeatStatesController } from './cameras.controller';
@Module({
  imports: [StreamModule],
  providers: [CamerasService, SeatObservationsService, SeatMonitorService, AlertsService],
  controllers: [CamerasController, CameraRegionsController, SeatStatesController, SeatObservationsController],
  exports: [AlertsService],
})
export class VisionModule {}
