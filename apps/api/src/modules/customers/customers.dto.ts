import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../../common/dto';

const PHONE = /^\+?[0-9 ]{8,15}$/;

export class CustomerCredentialsDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsString()
  @Matches(/^[a-z0-9_.]{3,32}$/)
  username!: string;
  @IsString() @Length(10, 128) password!: string;
}

export class CreateCustomerAccountDto extends CustomerCredentialsDto {
  @IsOptional() @Trim() @IsString() @Matches(/^[0-9]{12}$/) citizenId?: string;
}

export class ResetCustomerPasswordDto {
  @IsString() @Length(10, 128) newPassword!: string;
}

export class CreateCustomerDto {
  @Trim() @IsString() @Length(1, 80) displayName!: string;
  @IsOptional() @Trim() @IsString() @Matches(PHONE) phone?: string;
  @IsOptional() @Trim() @IsString() @Matches(/^[0-9]{12}$/) citizenId?: string;
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CustomerCredentialsDto)
  account?: CustomerCredentialsDto;
}

export class UpdateCustomerDto {
  @IsOptional() @Trim() @IsString() @Length(1, 80) displayName?: string;
  @IsOptional() @Trim() @IsString() @Matches(PHONE) phone?: string;
  @IsOptional() @Trim() @IsString() @Matches(/^[0-9]{12}$/) citizenId?: string | null;
}

export class ListCustomersDto {
  @IsOptional() @Trim() @IsString() @MaxLength(50) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
