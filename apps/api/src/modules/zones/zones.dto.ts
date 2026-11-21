import { IsString, Length, Matches } from 'class-validator';
import { CODE_PATTERN, Trim, UpperCode } from '../../common/dto';

export class CreateZoneDto {
  @UpperCode() @IsString() @Matches(CODE_PATTERN) code!: string;
  @Trim() @IsString() @Length(1, 80) name!: string;
}

export class UpdateZoneDto {
  @Trim() @IsString() @Length(1, 80) name!: string;
}
