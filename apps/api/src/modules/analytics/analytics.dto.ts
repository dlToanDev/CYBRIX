import { EventSource, Severity } from '@prisma/client';
import { IsIn, IsISO8601, IsOptional, IsString, Matches } from 'class-validator';

export class AnalyticsOverviewDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  to?: string;

  @IsOptional()
  @IsString()
  zone?: string;

  @IsOptional()
  @IsIn(['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
  severity?: Severity;

  @IsOptional()
  @IsIn(['API', 'VISION', 'WORKER', 'ANALYTICS', 'SIMULATED'])
  source?: EventSource;

  @IsOptional()
  @IsString()
  eventType?: string;
}
