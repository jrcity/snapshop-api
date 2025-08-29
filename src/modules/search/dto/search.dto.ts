import {
  IsOptional,
  IsString,
  IsNumber,
  IsEnum,
  IsBoolean,
  Min,
  Max,
  IsArray,
  IsDateString,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SearchAnalytics } from 'src/common/types';

export enum SortOrder {
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
  NEWEST = 'newest',
  OLDEST = 'oldest',
  POPULAR = 'popular',
  RATING = 'rating',
  RELEVANCE = 'relevance',
  DISTANCE = 'distance',
}

export enum ProductCategory {
  ELECTRONICS = 'electronics',
  FASHION = 'fashion',
  BEAUTY = 'beauty',
  HOME = 'home',
  BOOKS = 'books',
  SPORTS = 'sports',
  AUTOMOTIVE = 'automotive',
  HEALTH = 'health',
  TOYS = 'toys',
  FOOD = 'food',
}

export class SearchFiltersDto {
  @ApiPropertyOptional({ enum: ProductCategory })
  @IsOptional()
  @IsEnum(ProductCategory)
  category?: ProductCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  subcategory?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  verified?: boolean;

  @ApiPropertyOptional({ enum: SortOrder, default: SortOrder.RELEVANCE })
  @IsOptional()
  @IsEnum(SortOrder)
  sort?: SortOrder = SortOrder.RELEVANCE;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vendorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class TextSearchDto {
  @ApiProperty({ description: 'Search query', minLength: 2, maxLength: 100 })
  @IsString()
  @Transform(({ value }) => value!.trim())
  query: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => SearchFiltersDto)
  filters?: SearchFiltersDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  trackSearch?: boolean = true;
}

export class ImageSearchDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  image: Express.Multer.File;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => SearchFiltersDto)
  filters?: SearchFiltersDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  extractText?: boolean = true;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  detectObjects?: boolean = true;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  generateEmbedding?: boolean = true;
}

export class SearchResultDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  description?: string;

  @ApiProperty()
  price: number;

  @ApiProperty({ type: [String] })
  images: string[];

  @ApiProperty()
  category: string;

  @ApiProperty()
  subcategory?: string;

  @ApiProperty({ type: [String] })
  tags: string[];

  @ApiProperty()
  vendor: {
    id: string;
    businessName: string;
    whatsappNumber: string;
    rating: number;
    verified: boolean;
    location: Location;
  };

  @ApiProperty()
  metadata: SearchAnalytics;

  @ApiPropertyOptional()
  similarity?: number;

  @ApiPropertyOptional()
  searchScore?: number;

  @ApiPropertyOptional()
  fuzzyScore?: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class ImageSearchResultDto {
  @ApiProperty()
  extractedText: string;

  @ApiProperty({ minimum: 0, maximum: 100 })
  confidence: number;

  @ApiProperty({ type: [String] })
  detectedObjects: string[];

  @ApiProperty({ type: [SearchResultDto] })
  results: SearchResultDto[];

  @ApiProperty()
  totalFound: number;

  @ApiProperty()
  searchTime: number;

  @ApiProperty({ type: [String] })
  suggestions: string[];

  @ApiPropertyOptional()
  searchId?: string;

  @ApiProperty()
  timestamp: Date;
}

export class TextSearchResultDto {
  @ApiProperty()
  query: string;

  @ApiProperty({ type: [SearchResultDto] })
  results: SearchResultDto[];

  @ApiProperty()
  totalFound: number;

  @ApiProperty()
  searchTime: number;

  @ApiProperty({ type: [String] })
  suggestions: string[];

  @ApiPropertyOptional()
  searchId?: string;

  @ApiProperty()
  timestamp: Date;

  @ApiPropertyOptional()
  filters?: SearchFiltersDto;
}
