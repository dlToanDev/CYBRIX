import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
export class RecordRunDto {
  @IsString() @Matches(/^[a-zA-Z0-9:_-]{1,80}$/) scriptName!: string;
  @IsString() @Matches(/^[a-zA-Z0-9:_.-]{1,200}$/) runKey!: string;
  @IsISO8601({ strict: true }) @Matches(/(Z|[+-]\d{2}:\d{2})$/) startedAt!: string;
  @IsOptional() @IsISO8601({ strict: true }) @Matches(/(Z|[+-]\d{2}:\d{2})$/) finishedAt?: string;
  @IsIn(['RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED']) status!:
    'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED';
  @IsOptional() @IsInt() @Min(0) @Max(2147483647) processedCount?: number;
  @IsOptional() @IsInt() @Min(0) @Max(2147483647) failedCount?: number;
  @IsOptional() @IsString() @Length(0, 2000) errorSummary?: string;
  @IsString() @Length(1, 200) host!: string;
  @IsOptional() @IsObject() metadata?: Record<string, unknown>;
}
export class ListRunsDto {
  @IsOptional() @IsString() @Length(1, 80) scriptName?: string;
  @IsOptional() @IsIn(['RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED']) status?:
    'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}
