import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { Trim } from '../../common/dto';

const PHONE = /^\+?[0-9 ]{8,15}$/;

export class CreateCustomerDto {
  @Trim() @IsString() @Length(1, 80) displayName!: string;
  @IsOptional() @Trim() @IsString() @Matches(PHONE) phone?: string;
}

export class UpdateCustomerDto {
  @IsOptional() @Trim() @IsString() @Length(1, 80) displayName?: string;
  @IsOptional() @Trim() @IsString() @Matches(PHONE) phone?: string;
}

export class ListCustomersDto {
  @IsOptional() @Trim() @IsString() @MaxLength(50) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
