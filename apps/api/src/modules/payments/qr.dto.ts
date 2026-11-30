import { Transform, Type } from 'class-transformer';
import { Equals, IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class BankQrSettingsDto {
  @IsBoolean() enabled!: boolean;
  @Matches(/^\d{6}$/) bankBin!: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^[A-Za-z0-9]{4,19}$/)
  accountNumber!: string;
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[đĐ]/g, 'D')
          .trim()
          .replace(/\s+/g, ' ')
          .toUpperCase()
      : value,
  )
  @Matches(/^[A-Z ]{5,50}$/)
  accountName!: string;
  @IsInt() @Min(0) version!: number;
}

export class CreateQrTopUpDto {
  @IsInt() @Min(1_000) @Max(10_000_000) amountVnd!: number;
}

export class ConfirmQrTransferDto {
  @Equals(true) transferReceivedConfirmed!: true;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9 ._:/-]{2,99}$/)
  bankReference!: string;
}

export class ListQrTransfersDto {
  @IsOptional() @IsIn(['PENDING', 'CONFIRMED', 'CANCELLED']) status?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 15;
}
