import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions, RequireScopes } from '../../common/decorators/require.decorator';
import { AnalyticsOverviewDto } from './analytics.dto';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
@RequirePermissions('analytics.read')
@RequireScopes('analytics:read')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('overview')
  async getOverview(@Query() query: AnalyticsOverviewDto) {
    return this.analytics.getOverview(query);
  }
}
