import { Type } from 'class-transformer';
import { IsDate, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class ListTransactionsDto {
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsIn(['TOP_UP', 'SESSION_CHARGE', 'REFUND', 'ADJUSTMENT']) type?: 'TOP_UP' | 'SESSION_CHARGE' | 'REFUND' | 'ADJUSTMENT';
  @IsOptional() @Type(() => Date) @IsDate() from?: Date;
  @IsOptional() @Type(() => Date) @IsDate() to?: Date;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
