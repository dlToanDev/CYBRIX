import { Transform, Type } from 'class-transformer';
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

const ROLE_CODES = ['ADMIN', 'STAFF', 'CUSTOMER'] as const;
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class CreateUserDto {
  @Transform(lower)
  @IsString()
  @Matches(/^[a-z0-9_.]{3,32}$/)
  username!: string;

  @IsOptional()
  @Transform(lower)
  @IsEmail()
  @MaxLength(120)
  email?: string;

  @IsString()
  @MinLength(10)
  @MaxLength(128)
  password!: string;

  @IsIn(ROLE_CODES)
  roleCode!: (typeof ROLE_CODES)[number];
}

export class UpdateUserDto {
  @IsOptional()
  @Transform(lower)
  @IsEmail()
  @MaxLength(120)
  email?: string;
}

export class ChangeRoleDto {
  @IsIn(ROLE_CODES)
  roleCode!: (typeof ROLE_CODES)[number];
}

export class PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
