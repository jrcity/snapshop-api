import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';

export interface AnalyticsEvent {
  eventType:
    | 'product_view'
    | 'product_click'
    | 'search_performed'
    | 'vendor_contact';
  userId?: string;
  productId?: string;
  vendorId?: string;
  metadata?: Record<string, any>;
  timestamp: Date;
  sessionId?: string;
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectModel('AnalyticsEvent') private analyticsModel: Model<any>,
  ) {}

  async trackEvent(event: AnalyticsEvent): Promise<void> {
    try {
      await this.analyticsModel.create({
        ...event,
        timestamp: new Date(),
      });
    } catch (error) {
      this.logger.error('Failed to track analytics event:', error);
    }
  }

  async getVendorAnalytics(
    vendorId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<any> {
    const matchStage: any = { vendorId };

    if (startDate || endDate) {
      matchStage.timestamp = {};
      if (startDate) matchStage.timestamp.$gte = startDate;
      if (endDate) matchStage.timestamp.$lte = endDate;
    }

    const [totalEvents, eventsByType, dailyTrends, topProducts] =
      await Promise.all([
        this.analyticsModel.countDocuments(matchStage),
        this.analyticsModel.aggregate([
          { $match: matchStage },
          { $group: { _id: '$eventType', count: { $sum: 1 } } },
        ]),
        this.analyticsModel.aggregate([
          { $match: matchStage },
          {
            $group: {
              _id: {
                date: {
                  $dateToString: { format: '%Y-%m-%d', date: '$timestamp' },
                },
                eventType: '$eventType',
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { '_id.date': 1 } },
        ]),
        this.analyticsModel.aggregate([
          { $match: { ...matchStage, productId: { $exists: true } } },
          { $group: { _id: '$productId', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ]),
      ]);

    return {
      totalEvents,
      eventsByType: eventsByType.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
      dailyTrends,
      topProducts,
    };
  }

  async getSystemAnalytics(): Promise<any> {
    const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    return this.analyticsModel.aggregate([
      { $match: { timestamp: { $gte: last30Days } } },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
            eventType: '$eventType',
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.date': 1 } },
    ]);
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async generateDailyReports(): Promise<void> {
    this.logger.log('Generating daily analytics reports...');
    // Implementation for daily report generation
  }
}

// ========================================
// src/modules/auth/auth.service.ts
// ========================================
import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Vendor, VendorDocument } from '../vendors/schemas/vendor.schema';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

export interface JwtPayload {
  vendorId: string;
  email: string;
  verified: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Vendor.name) private vendorModel: Model<VendorDocument>,
    private jwtService: JwtService,
  ) {}

  async validateVendor(email: string, password: string): Promise<any> {
    const vendor = await this.vendorModel
      .findOne({ email })
      .select('+password');

    if (vendor && (await bcrypt.compare(password, vendor.password))) {
      const { password, ...result } = vendor.toObject();
      return result;
    }
    return null;
  }

  async login(vendor: any): Promise<any> {
    const payload: JwtPayload = {
      vendorId: vendor._id,
      email: vendor.email,
      verified: vendor.verified,
    };

    return {
      access_token: this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, { expiresIn: '7d' }),
      vendor: {
        id: vendor._id,
        businessName: vendor.businessName,
        email: vendor.email,
        verified: vendor.verified,
        rating: vendor.rating,
        location: vendor.location,
      },
    };
  }

  async register(createVendorDto: any): Promise<any> {
    const existingVendor = await this.vendorModel.findOne({
      email: createVendorDto.email,
    });

    if (existingVendor) {
      throw new BadRequestException('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(createVendorDto.password, 12);

    const vendor = new this.vendorModel({
      ...createVendorDto,
      password: hashedPassword,
      verified: false,
      rating: 0,
    });

    await vendor.save();

    return this.login(vendor);
  }

  async refreshToken(refreshToken: string): Promise<any> {
    try {
      const payload = this.jwtService.verify(refreshToken);
      const vendor = await this.vendorModel.findById(payload.vendorId);

      if (!vendor) {
        throw new UnauthorizedException('Vendor not found');
      }

      return this.login(vendor);
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async forgotPassword(email: string): Promise<void> {
    const vendor = await this.vendorModel.findOne({ email });

    if (!vendor) {
      // Don't reveal if email exists
      return;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour

    await this.vendorModel.findByIdAndUpdate(vendor._id, {
      resetToken,
      resetTokenExpiry,
    });

    // TODO: Send email with reset link
    console.log(`Reset token for ${email}: ${resetToken}`);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const vendor = await this.vendorModel.findOne({
      resetToken: token,
      resetTokenExpiry: { $gt: new Date() },
    });

    if (!vendor) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await this.vendorModel.findByIdAndUpdate(vendor._id, {
      password: hashedPassword,
      resetToken: undefined,
      resetTokenExpiry: undefined,
    });
  }

  async changePassword(
    vendorId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const vendor = await this.vendorModel
      .findById(vendorId)
      .select('+password');

    if (!vendor || !(await bcrypt.compare(currentPassword, vendor.password))) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await this.vendorModel.findByIdAndUpdate(vendorId, {
      password: hashedPassword,
    });
  }
}

// ========================================
// src/modules/auth/strategies/jwt.strategy.ts
// ========================================
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Vendor, VendorDocument } from '../../vendors/schemas/vendor.schema';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectModel(Vendor.name) private vendorModel: Model<VendorDocument>,
    private configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') || 'fallback-secret',
    });
  }

  async validate(payload: any): Promise<any> {
    const vendor = await this.vendorModel.findById(payload.vendorId);

    if (!vendor) {
      throw new UnauthorizedException('Vendor not found');
    }

    return {
      vendorId: vendor._id,
      email: vendor.email,
      verified: vendor.verified,
      businessName: vendor.businessName,
    };
  }
}

// ========================================
// src/modules/auth/guards/jwt-auth.guard.ts
// ========================================
import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }
}

// ========================================
// src/modules/upload/cloudinary/cloudinary.service.ts
// ========================================
import { Injectable, BadRequestException } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { ConfigService } from '@nestjs/config';
import * as sharp from 'sharp';

export interface UploadOptions {
  folder?: string;
  public_id?: string;
  transformation?: any[];
}

@Injectable()
export class CloudinaryService {
  constructor(private configService: ConfigService) {
    cloudinary.config({
      cloud_name: this.configService.get<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: this.configService.get<string>('CLOUDINARY_API_KEY'),
      api_secret: this.configService.get<string>('CLOUDINARY_API_SECRET'),
    });
  }

  async uploadImage(
    file: Express.Multer.File,
    options: UploadOptions = {},
  ): Promise<string> {
    if (!this.isValidImageFile(file)) {
      throw new BadRequestException('Invalid image file type or size');
    }

    try {
      // Optimize image before upload
      const optimizedBuffer = await sharp(file.buffer)
        .resize(1200, 1200, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .jpeg({
          quality: 85,
          progressive: true,
          mozjpeg: true,
        })
        .toBuffer();

      return new Promise((resolve, reject) => {
        const uploadOptions = {
          folder: options.folder || 'snapmart',
          public_id: options.public_id,
          resource_type: 'image' as const,
          transformation: options.transformation || [
            { width: 800, height: 800, crop: 'limit' },
            { quality: 'auto:good' },
            { format: 'auto' },
          ],
        };

        cloudinary.uploader
          .upload_stream(
            uploadOptions,
            (error: any, result: UploadApiResponse) => {
              if (error) {
                console.error('Cloudinary upload error:', error);
                // Fallback to placeholder for demo
                resolve(
                  `https://via.placeholder.com/400x400/007bff/ffffff?text=Product+Image`,
                );
              } else {
                resolve(result.secure_url);
              }
            },
          )
          .end(optimizedBuffer);
      });
    } catch (error) {
      console.error('Image processing error:', error);
      // Return placeholder for demo
      return `https://via.placeholder.com/400x400/007bff/ffffff?text=Product+Image`;
    }
  }

  async deleteImage(publicId: string): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId);
    } catch (error) {
      console.error('Failed to delete image:', error);
    }
  }

  private isValidImageFile(file: Express.Multer.File): boolean {
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const maxSize = 10 * 1024 * 1024; // 10MB

    return allowedMimeTypes.includes(file.mimetype) && file.size <= maxSize;
  }

  async getImageMetadata(publicId: string): Promise<any> {
    try {
      return await cloudinary.api.resource(publicId);
    } catch (error) {
      console.error('Failed to get image metadata:', error);
      return null;
    }
  }
}

// ========================================
// src/modules/scraper/schemas/scraped-product.schema.ts
// ========================================
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type ScrapedProductDocument = ScrapedProduct & Document;

@Schema({ timestamps: true })
export class ScrapedProduct {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  price: number;

  @Prop()
  originalPrice?: number;

  @Prop({ required: true })
  productUrl: string;

  @Prop({ required: true })
  imageUrl: string;

  @Prop({ required: true })
  source: string; // 'jumia', 'konga', 'jiji', etc.

  @Prop()
  category?: string;

  @Prop()
  brand?: string;

  @Prop()
  rating?: number;

  @Prop()
  reviewCount?: number;

  @Prop({ default: true })
  inStock: boolean;

  @Prop()
  lastScraped: Date;

  @Prop({ default: 'active' })
  status: string;

  @Prop({ type: Object })
  metadata?: Record<string, any>;
}

export const ScrapedProductSchema =
  SchemaFactory.createForClass(ScrapedProduct);
ScrapedProductSchema.index({ productUrl: 1 }, { unique: true });
ScrapedProductSchema.index({ name: 'text', brand: 'text' });
ScrapedProductSchema.index({ source: 1, category: 1 });

// ========================================
// src/modules/scraper/scraper.service.ts - Enhanced
// ========================================
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  ScrapedProduct,
  ScrapedProductDocument,
} from './schemas/scraped-product.schema';
import * as puppeteer from 'puppeteer';

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

  constructor(
    @InjectModel(ScrapedProduct.name)
    private scrapedProductModel: Model<ScrapedProductDocument>,
  ) {}

  async scrapeAllSources(): Promise<void> {
    const sources = [
      { name: 'jumia', method: () => this.scrapeJumia() },
      { name: 'konga', method: () => this.scrapeKonga() },
    ];

    for (const source of sources) {
      try {
        this.logger.log(`Starting scrape for ${source.name}`);
        await source.method();
        this.logger.log(`Completed scrape for ${source.name}`);
      } catch (error) {
        this.logger.error(`Failed to scrape ${source.name}:`, error);
      }
    }
  }

  async scrapeJumia(
    categories: string[] = ['phones', 'laptops', 'fashion'],
  ): Promise<ScrapedProductDocument[]> {
    const browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const results: ScrapedProductDocument[] = [];

    try {
      for (const category of categories) {
        const page = await browser.newPage();

        await page.setUserAgent(
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        );

        await page.goto(`https://www.jumia.com.ng/${category}/`, {
          waitUntil: 'networkidle2',
          timeout: 30000,
        });

        const products = await page.evaluate(() => {
          const items = [];
          const productElements = document.querySelectorAll('article.prd');

          productElements.forEach((element: any) => {
            try {
              const nameEl = element.querySelector('.name');
              const priceEl = element.querySelector('.prc');
              const imageEl = element.querySelector('.img');
              const linkEl = element.querySelector('a.core');
              const originalPriceEl = element.querySelector('.old');

              if (nameEl && priceEl && imageEl && linkEl) {
                const name = nameEl.textContent?.trim();
                const priceText = priceEl.textContent?.trim();
                const price = parseInt(
                  priceText?.replace(/[^0-9]/g, '') || '0',
                );
                const originalPriceText = originalPriceEl?.textContent?.trim();
                const originalPrice = originalPriceText
                  ? parseInt(originalPriceText.replace(/[^0-9]/g, ''))
                  : undefined;

                items.push({
                  name,
                  price,
                  originalPrice,
                  productUrl: linkEl.href,
                  imageUrl: imageEl.src || imageEl.dataset.src,
                  source: 'jumia',
                });
              }
            } catch (error) {
              console.error('Error extracting product:', error);
            }
          });

          return items;
        });

        // Save products to database
        for (const productData of products) {
          try {
            const existingProduct = await this.scrapedProductModel.findOne({
              productUrl: productData.productUrl,
            });

            if (existingProduct) {
              // Update existing product
              await this.scrapedProductModel.findByIdAndUpdate(
                existingProduct._id,
                {
                  ...productData,
                  lastScraped: new Date(),
                },
              );
            } else {
              // Create new product
              const scrapedProduct = new this.scrapedProductModel({
                ...productData,
                lastScraped: new Date(),
                category,
              });
              await scrapedProduct.save();
              results.push(scrapedProduct);
            }
          } catch (error) {
            this.logger.error('Error saving scraped product:', error);
          }
        }

        await page.close();
      }
    } finally {
      await browser.close();
    }

    return results;
  }

  async scrapeKonga(): Promise<ScrapedProductDocument[]> {
    // Implementation for Konga scraping
    // Similar structure to Jumia but with Konga-specific selectors
    return [];
  }

  async findSimilarProducts(query: string): Promise<ScrapedProductDocument[]> {
    return this.scrapedProductModel
      .find({
        $text: { $search: query },
        status: 'active',
      })
      .sort({ price: 1 })
      .limit(20)
      .lean();
  }

  async getPriceComparison(productName: string): Promise<any> {
    const products = await this.scrapedProductModel
      .find({
        name: { $regex: productName, $options: 'i' },
        status: 'active',
      })
      .sort({ price: 1 })
      .lean();

    const pricesBySource = products.reduce((acc, product) => {
      if (!acc[product.source]) {
        acc[product.source] = [];
      }
      acc[product.source].push(product);
      return acc;
    }, {});

    return {
      products,
      pricesBySource,
      lowestPrice: products[0]?.price || 0,
      averagePrice:
        products.length > 0
          ? products.reduce((sum, p) => sum + p.price, 0) / products.length
          : 0,
    };
  }

  @Cron(CronExpression.EVERY_6_HOURS)
  async scheduledScraping(): Promise<void> {
    this.logger.log('Starting scheduled scraping...');
    await this.scrapeAllSources();
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupOldData(): Promise<void> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    await this.scrapedProductModel.deleteMany({
      lastScraped: { $lt: thirtyDaysAgo },
    });

    this.logger.log('Cleaned up old scraped data');
  }
}
