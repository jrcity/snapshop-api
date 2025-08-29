import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';

export enum AnalyticsEventType {
  PRODUCT_VIEW = 'product_view',
  PRODUCT_CLICK = 'product_click',
  SEARCH_PERFORMED = 'search_performed',
  VENDOR_VIEW = 'vendor_view',
  VENDOR_CONTACT = 'vendor_contact',
  IMAGE_UPLOAD = 'image_upload',
  FILTER_APPLIED = 'filter_applied',
}

export class TrackEventDto {
  @ApiProperty({ enum: AnalyticsEventType })
  @IsEnum(AnalyticsEventType)
  eventType: AnalyticsEventType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  searchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  metadata?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sessionId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deviceInfo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  userAgent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  ipAddress?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referrer?: string;
}

export class AnalyticsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(AnalyticsEventType)
  eventType?: AnalyticsEventType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiPropertyOptional({ enum: ['hour', 'day', 'week', 'month'] })
  @IsOptional()
  @IsString()
  groupBy?: 'hour' | 'day' | 'week' | 'month' = 'day';
}

export class AnalyticsResponseDto {
  @ApiProperty()
  totalEvents: number;

  @ApiProperty()
  timeSeriesData: {
    date: string;
    count: number;
    eventType?: AnalyticsEventType;
  }[];

  @ApiProperty()
  topProducts: {
    productId: string;
    productName: string;
    eventCount: number;
  }[];

  @ApiProperty()
  topVendors: {
    vendorId: string;
    businessName: string;
    eventCount: number;
  }[];

  @ApiProperty()
  topSearchTerms: {
    term: string;
    count: number;
  }[];

  @ApiProperty()
  conversionMetrics: {
    searchToView: number;
    viewToClick: number;
    clickToContact: number;
  };
}
