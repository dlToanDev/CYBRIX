import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { VisionModule } from '../cameras/vision.module';
import { StreamModule } from '../stream/stream.module';
import { AnomaliesController } from '../anomalies/anomalies.controller';
import { AlertsController } from '../alerts/alerts.controller';
import { AutomationController } from './automation.controller';
import { AutomationService } from './automation.service';
@Module({
  imports: [VisionModule, StreamModule, AuditModule],
  controllers: [AutomationController, AnomaliesController, AlertsController],
  providers: [AutomationService],
})
export class AutomationModule {}
