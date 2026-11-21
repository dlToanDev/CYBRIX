import { Type } from 'class-transformer';
import { Equals, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class ConfirmPaymentDto {
  @IsIn(['CASH']) method!: 'CASH';
  @Equals(true) cashReceivedConfirmed!: true;
}

export class ListPaymentsDto {
  @IsOptional() @IsIn(['PENDING', 'CONFIRMED', 'FAILED', 'REFUNDED']) status?: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'REFUNDED';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
