import { EventSource, Severity } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsIn, IsISO8601, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** `YYYY-MM-DD` (ngày lịch Asia/Ho_Chi_Minh) hoặc ISO 8601 date-time có offset tường minh. */
const DATE_OR_OFFSET_DATETIME = /^(\d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2}T.+(Z|[+-]\d{2}:\d{2}))$/;
const trimOrUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

export class AnalyticsOverviewDto {
  /** Cận dưới (bao gồm). Ngày lịch → 00:00 giờ VN của ngày đó. */
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(DATE_OR_OFFSET_DATETIME)
  from?: string;

  /** Cận trên. Ngày lịch → bao gồm trọn ngày (cận loại trừ = 00:00 giờ VN ngày kế tiếp); date-time → loại trừ. */
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(DATE_OR_OFFSET_DATETIME)
  to?: string;

  /** Mã khu vực (zones.code). */
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsString()
  @MaxLength(64)
  zone?: string;

  @IsOptional()
  @IsIn(['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
  severity?: Severity;

  @IsOptional()
  @IsIn(['API', 'VISION', 'WORKER', 'ANALYTICS', 'SIMULATED'])
  source?: EventSource;

  @IsOptional()
  @Transform(trimOrUndefined)
  @IsString()
  @MaxLength(64)
  eventType?: string;
}
