import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { RequireScopes } from '../../common/decorators/require.decorator';
import { SeatObservationsService } from './seat-observations.service';
@Controller('internal/seat-observations')
export class SeatObservationsController {
  constructor(private readonly service: SeatObservationsService) {}
  @Post()
  @HttpCode(202)
  @RequireScopes('seat:observe')
  ingest(@Body() body: unknown) {
    return this.service.ingest(body);
  }
}
