import { Type } from 'class-transformer';
import { IsDate, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CreatePricingRuleDto {
  @IsUUID() zoneId!: string;
  @IsInt() @Min(1) @Max(1_000_000) pricePerHourVnd!: number;
  @Type(() => Date) @IsDate() startsAt!: Date;
  @IsOptional() @Type(() => Date) @IsDate() endsAt?: Date;
}

export class ListPricingRulesDto {
  @IsOptional() @IsUUID() zoneId?: string;
}
