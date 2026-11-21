
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min, ValidateIf } from 'class-validator';
import { CODE_PATTERN, Trim, UpperCode } from '../../common/dto';

export class CreateStationDto {
  @IsUUID() zoneId!: string;
  @UpperCode() @IsString() @Matches(CODE_PATTERN) code!: string;
  @Trim() @IsString() @Length(1, 80) name!: string;
  @IsOptional() @IsInt() @Min(0) @Max(10_000) position?: number;
}

export class UpdateStationDto {
  @IsOptional() @IsUUID() zoneId?: string;
  @IsOptional() @Trim() @IsString() @Length(1, 80) name?: string;
  @IsOptional() @IsInt() @Min(0) @Max(10_000) position?: number;
}

export class ListStationsDto {
  @IsOptional() @IsUUID() zoneId?: string;
}

export class AssignSeatDto {
  @ValidateIf((_, v) => v !== null) @IsUUID() seatId!: string | null;
}

export class MaintenanceDto {
  @IsIn(['NORMAL', 'MAINTENANCE']) status!: 'NORMAL' | 'MAINTENANCE';
  @IsOptional() @Trim() @IsString() @Length(0, 200) reason?: string;
}

