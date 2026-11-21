import { Equals, IsIn, IsInt, Max, Min } from 'class-validator';

export class TopUpDto {
  @IsInt() @Min(1_000) @Max(10_000_000) amountVnd!: number;
  @IsIn(['CASH', 'DEMO_TRANSFER']) method!: 'CASH' | 'DEMO_TRANSFER';
  /** Nhân viên xác nhận đã nhận đủ tiền (bắt buộc true). */
  @Equals(true) cashReceivedConfirmed!: true;
}
