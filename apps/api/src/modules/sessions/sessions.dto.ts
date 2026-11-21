import { Type } from 'class-transformer';
import { IsBoolean, IsDate, IsIn, IsInt, IsOptional, IsUUID, Max, Min, ValidateIf } from 'class-validator';

export class StartSessionDto {
  @IsUUID() stationId!: string;
  @ValidateIf((_, v) => v !== null) @IsUUID() customerId!: string | null;
}

export class ListSessionsDto {
  @IsOptional() @IsIn(['ACTIVE', 'PAUSED', 'ENDED', 'CANCELLED']) status?: 'ACTIVE' | 'PAUSED' | 'ENDED' | 'CANCELLED';
  @IsOptional() @IsUUID() stationId?: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @Type(() => Date) @IsDate() from?: Date;
  @IsOptional() @Type(() => Date) @IsDate() to?: Date;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}

export class EndSessionDto {
  @IsIn(['WALLET', 'CASH', 'DEFERRED']) paymentMethod!: 'WALLET' | 'CASH' | 'DEFERRED';
  @IsOptional() @IsBoolean() cashReceivedConfirmed?: boolean;
}
