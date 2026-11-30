import { IsBoolean, IsDateString, IsInt, IsOptional, IsString, Length, Matches, Min } from 'class-validator';
import { Trim } from '../../common/dto';

export class SaveAnnouncementDto {
  @Trim() @IsString() @Length(1, 120) title!: string;
  @Trim() @IsString() @Length(1, 4000) content!: string;
  @IsBoolean() enabled!: boolean;
  @IsOptional() @IsDateString({ strict: true }) @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/i) startsAt?:
    string | null;
  @IsOptional() @IsDateString({ strict: true }) @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/i) endsAt?: string | null;
}

export class AnnouncementVersionDto {
  @IsInt() @Min(0) version!: number;
}

export class UpdateAnnouncementDto extends SaveAnnouncementDto {
  @IsInt() @Min(0) version!: number;
}

export class ToggleAnnouncementDto extends AnnouncementVersionDto {
  @IsBoolean() enabled!: boolean;
}
