import { IsArray, IsIn, IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator';
import { Trim } from '../../common/dto';
export class CreateCameraDto {
  @IsString() @Matches(/^[a-z0-9-]{2,32}$/) code!: string;
  @Trim() @IsString() @Length(1, 80) name!: string;
  @IsIn(['VIDEO_FILE', 'RTSP', 'SIMULATED']) sourceType!: 'VIDEO_FILE' | 'RTSP' | 'SIMULATED';
  @IsString() @Length(1, 2048) sourceRef!: string;
}
export class UpdateCameraDto {
  @IsOptional() @Trim() @IsString() @Length(1, 80) name?: string;
  @IsOptional() @IsIn(['VIDEO_FILE', 'RTSP', 'SIMULATED']) sourceType?: 'VIDEO_FILE' | 'RTSP' | 'SIMULATED';
  @IsOptional() @IsString() @Length(1, 2048) sourceRef?: string;
  @IsOptional() @IsIn(['ACTIVE', 'DISABLED']) status?: 'ACTIVE' | 'DISABLED';
}
export class RegionDto {
  @IsUUID() cameraId!: string;
  @IsUUID() seatId!: string;
  @IsArray() polygon!: [number, number][];
}
export class ListRegionsDto {
  @IsUUID() cameraId!: string;
}
