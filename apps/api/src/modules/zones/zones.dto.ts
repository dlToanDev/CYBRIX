import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsString, IsUUID, Length, Matches, Max, Min, ValidateNested } from 'class-validator';
import { CODE_PATTERN, Trim, UpperCode } from '../../common/dto';

export class CreateZoneDto {
  @UpperCode() @IsString() @Matches(CODE_PATTERN) code!: string;
  @Trim() @IsString() @Length(1, 80) name!: string;
}

export class UpdateZoneDto {
  @Trim() @IsString() @Length(1, 80) name!: string;
}

export class FloorPlacementDto {
  @IsUUID() stationId!: string;
  @IsInt() @Min(0) @Max(99) row!: number;
  @IsInt() @Min(0) @Max(19) column!: number;
}

export class SaveFloorLayoutDto {
  @IsInt() @Min(1) @Max(20) columns!: number;
  @IsInt() @Min(1) @Max(100) rows!: number;
  @IsInt() @Min(0) version!: number;
  @IsArray() @ArrayMaxSize(2000) @ValidateNested({ each: true }) @Type(() => FloorPlacementDto)
  placements!: FloorPlacementDto[];
}
