import { Type } from 'class-transformer';
import { IsDate, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class ListEventsDto {
  @IsOptional() @Type(() => Date) @IsDate() from?: Date;
  @IsOptional() @Type(() => Date) @IsDate() to?: Date;
  @IsOptional() @Matches(/^[A-Z_]{2,64}$/) eventType?: string;
  @IsOptional() @IsIn(['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']) severity?: 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  @IsOptional() @IsIn(['API', 'VISION', 'WORKER', 'ANALYTICS', 'SIMULATED']) source?: 'API' | 'VISION' | 'WORKER' | 'ANALYTICS' | 'SIMULATED';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500) limit?: number;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}
