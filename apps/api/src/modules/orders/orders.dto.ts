import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  ValidateIf,
} from 'class-validator';
import { MenuCategory, ServiceOrderStatus } from '@prisma/client';
import { CODE_PATTERN, Trim, UpperCode } from '../../common/dto';

export class MenuQueryDto {
  @IsOptional() @IsIn(['true', 'false']) includeInactive?: string;
}

export class SaveMenuItemDto {
  @UpperCode() @IsString() @Matches(CODE_PATTERN) code!: string;
  @Trim() @IsString() @Length(1, 100) name!: string;
  @Trim() @IsString() @Length(0, 500) description = '';
  @IsEnum(MenuCategory) category!: MenuCategory;
  @IsInt() @Min(1) @Max(1_000_000) priceVnd!: number;
  @IsBoolean() available = true;
  @IsBoolean() active = true;
  // Omitted keeps the current photo; null explicitly removes it.
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(2_796_300)
  image?: string | null;
}

export class UpdateMenuItemDto extends SaveMenuItemDto {
  @IsInt() @Min(0) version!: number;
}

export class OrderLineDto {
  @IsUUID() menuItemId!: string;
  @IsInt() @Min(1) @Max(99) quantity!: number;
  @IsInt() @Min(1) @Max(1_000_000) expectedPriceVnd!: number;
}

export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ArrayUnique((item: OrderLineDto) => item.menuItemId)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  items!: OrderLineDto[];
  @Trim() @IsString() @Length(0, 500) note = '';
}

export class OrderQueryDto {
  @IsOptional() @IsEnum(ServiceOrderStatus) status?: ServiceOrderStatus;
  @IsOptional() @IsUUID() sessionId?: string;
  @IsOptional() @IsUUID() stationId?: string;
  @IsOptional() @Trim() @IsString() @Length(0, 100) q?: string;
  @IsOptional() @IsIn(['true', 'false']) unpaid?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit = 20;
}

export class OrderStatusDto {
  @IsEnum(ServiceOrderStatus) status!: ServiceOrderStatus;
  @IsInt() @Min(0) version!: number;
  @IsOptional() @Trim() @IsString() @Length(0, 300) reason?: string;
}

export class ConfirmOrderCashDto {
  @IsBoolean() @Equals(true) cashReceivedConfirmed!: boolean;
}
