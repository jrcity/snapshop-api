import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { IImageMetadata } from 'src/common/types';
export enum ImageType {
  PRODUCT = 'product',
  VENDOR_LOGO = 'vendor_logo',
  SEARCH = 'search',
}

export class UploadImageDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  image: Express.Multer.File;

  @ApiProperty({ enum: ImageType })
  @IsEnum(ImageType)
  type: ImageType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  entityId?: string;
}

export class UploadResponseDto {
  @ApiProperty()
  url: string;

  @ApiProperty()
  publicId: string;

  @ApiProperty()
  width: number;

  @ApiProperty()
  height: number;

  @ApiProperty()
  format: string;

  @ApiProperty()
  size: number;

  @ApiProperty()
  metadata: IImageMetadata;
}
