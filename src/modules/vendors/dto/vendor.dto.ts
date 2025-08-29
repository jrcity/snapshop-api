import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { SearchResultDto } from 'src/modules/search/dto/search.dto';

export enum SubscriptionPlan {
  FREE = 'free',
  BASIC = 'basic',
  PREMIUM = 'premium',
}

export enum VendorStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended',
  PENDING = 'pending',
}

export class CreateVendorDto {
  @ApiProperty({ minLength: 2, maxLength: 100 })
  @IsString()
  @Transform(({ value }) => value?.trim())
  businessName: string;

  @ApiProperty({ description: 'Nigerian phone number' })
  @IsString()
  @Transform(({ value }) => value?.replace(/\s/g, ''))
  phoneNumber: string;

  @ApiProperty({ description: 'WhatsApp Business number' })
  @IsString()
  @Transform(({ value }) => value?.replace(/\s/g, ''))
  whatsappNumber: string;

  @ApiProperty({ format: 'email' })
  @IsString()
  @Transform(({ value }) => value?.toLowerCase().trim())
  email: string;

  @ApiProperty({ minLength: 6 })
  @IsString()
  password: string;

  @ApiProperty({ type: 'object' })
  @Type(() => LocationDto)
  location: LocationDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  website?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  businessCategories?: string[];
}

export class LocationDto {
  @ApiProperty()
  @IsString()
  state: string;

  @ApiProperty()
  @IsString()
  city: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => CoordinatesDto)
  coordinates?: CoordinatesDto;
}

export class CoordinatesDto {
  @ApiProperty()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;
}

export class UpdateVendorDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  businessName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  whatsappNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => LocationDto)
  location?: LocationDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  website?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  businessCategories?: string[];
}

export class VendorLoginDto {
  @ApiProperty()
  @IsString()
  @Transform(({ value }) => value?.toLowerCase().trim())
  email: string;

  @ApiProperty()
  @IsString()
  password: string;
}

export class VendorResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  businessName: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  phoneNumber: string;

  @ApiProperty()
  whatsappNumber: string;

  @ApiProperty()
  verified: boolean;

  @ApiProperty()
  rating: number;

  @ApiProperty()
  location: Location;

  @ApiProperty()
  subscription: {
    plan: SubscriptionPlan;
    expiresAt?: Date;
  };

  @ApiProperty()
  status: VendorStatus;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  totalProducts: number;

  @ApiPropertyOptional()
  description?: string;

  @ApiPropertyOptional()
  website?: string;

  @ApiPropertyOptional()
  businessCategories?: string[];
}

export class VendorDashboardDto {
  @ApiProperty()
  vendor: VendorResponseDto;

  @ApiProperty()
  metrics: {
    totalProducts: number;
    activeProducts: number;
    totalViews: number;
    totalClicks: number;
    conversionRate: number;
    revenueThisMonth: number;
    ordersThisMonth: number;
  };

  @ApiProperty()
  recentProducts: SearchResultDto[];

  @ApiProperty()
  popularProducts: SearchResultDto[];

  @ApiProperty()
  analytics: {
    viewsThisWeek: number[];
    clicksThisWeek: number[];
    topSearchTerms: string[];
    categoryPerformance: { category: string; views: number; sales: number }[];
  };
}
