import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from './schemas/product.schema';
import { Vendor, VendorDocument } from '../vendors/schemas/vendor.schema';
import { CloudinaryService } from '../upload/cloudinary/cloudinary.service';
import { SearchService } from '../search/search.service';

export interface CreateProductDto {
  name: string;
  description?: string;
  price: number;
  category: string;
  subcategory?: string;
  tags?: string[];
}

export interface UpdateProductDto {
  name?: string;
  description?: string;
  price?: number;
  category?: string;
  subcategory?: string;
  tags?: string[];
  status?: 'active' | 'inactive' | 'pending';
}

export interface ProductFilters {
  category?: string;
  subcategory?: string;
  status?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Vendor.name) private vendorModel: Model<VendorDocument>,
    private cloudinaryService: CloudinaryService,
    private searchService: SearchService,
  ) {}

  async createProduct(
    vendorId: string,
    createProductDto: CreateProductDto,
    images: Express.Multer.File[],
  ): Promise<ProductDocument> {
    if (!images || images.length === 0) {
      throw new BadRequestException('At least one product image is required');
    }

    if (images.length > 10) {
      throw new BadRequestException('Maximum 10 images allowed per product');
    }

    // Validate vendor exists and is active
    const vendor = await this.vendorModel.findById(vendorId);
    if (!vendor) {
      throw new NotFoundException('Vendor not found');
    }

    try {
      // Upload images to Cloudinary with optimization
      const imageUrls = await Promise.all(
        images.map((image, index) =>
          this.cloudinaryService.uploadImage(image, {
            folder: `snapmart/vendors/${vendorId}/products`,
            public_id: `product_${Date.now()}_${index}`,
          }),
        ),
      );

      // Extract text from the first (main) image for searchability
      const extractedText = await this.extractTextFromProductImage(images[0]);

      // Generate image embedding for similarity search
      const imageEmbedding = await this.searchService.generateImageEmbedding(
        images[0].buffer,
      );

      // Auto-generate tags from name and description
      const generatedTags = this.generateSmartTags(
        createProductDto.name,
        createProductDto.description || '',
        createProductDto.category,
      );

      const allTags = [
        ...new Set([...(createProductDto.tags || []), ...generatedTags]),
      ];

      // Create product
      const product = new this.productModel({
        ...createProductDto,
        vendorId: new Types.ObjectId(vendorId),
        images: imageUrls,
        extractedText,
        imageEmbedding,
        tags: allTags,
        status: vendor.verified ? 'active' : 'pending',
      });

      const savedProduct = await product.save();

      // Update vendor's products array
      await this.vendorModel.findByIdAndUpdate(vendorId, {
        $push: { products: savedProduct._id },
      });

      return savedProduct.populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      );
    } catch (error) {
      throw new BadRequestException(
        `Failed to create product: ${error.message}`,
      );
    }
  }

  async extractTextFromProductImage(
    image: Express.Multer.File,
  ): Promise<string> {
    try {
      // Use the SearchService OCR functionality
      return await this.searchService.extractTextFromImage(image.buffer);
    } catch (error) {
      console.warn('OCR extraction failed for product image:', error);
      return '';
    }
  }

  generateSmartTags(
    name: string,
    description: string,
    category: string,
  ): string[] {
    const text = `${name} ${description} ${category}`.toLowerCase();
    const words = text
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2)
      .filter(
        (word) =>
          !['the', 'and', 'or', 'but', 'for', 'with', 'this', 'that'].includes(
            word,
          ),
      );

    // Remove duplicates and return top 10
    return [...new Set(words)].slice(0, 10);
  }

  async updateProduct(
    productId: string,
    vendorId: string,
    updateDto: UpdateProductDto,
    newImages?: Express.Multer.File[],
  ): Promise<ProductDocument> {
    const product = await this.productModel.findOne({
      _id: productId,
      vendorId,
    });

    if (!product) {
      throw new NotFoundException('Product not found or access denied');
    }

    const updateData: any = { ...updateDto };

    // Handle new images if provided
    if (newImages && newImages.length > 0) {
      const newImageUrls = await Promise.all(
        newImages.map((image, index) =>
          this.cloudinaryService.uploadImage(image, {
            folder: `snapmart/vendors/${vendorId}/products`,
            public_id: `product_${productId}_${Date.now()}_${index}`,
          }),
        ),
      );

      // Replace existing images or append
      updateData.images = [...product.images, ...newImageUrls].slice(0, 10);

      // Re-extract text from new main image
      updateData.extractedText = await this.extractTextFromProductImage(
        newImages[0],
      );
      updateData.imageEmbedding =
        await this.searchService.generateImageEmbedding(newImages[0].buffer);
    }

    // Update tags if name or description changed
    if (updateDto.name || updateDto.description) {
      const newTags = this.generateSmartTags(
        updateDto.name || product.name,
        updateDto.description || product.description,
        updateDto.category || product.category,
      );
      updateData.tags = [...new Set([...product.tags, ...newTags])];
    }

    return this.productModel
      .findByIdAndUpdate(productId, updateData, { new: true })
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      );
  }

  async deleteProduct(productId: string, vendorId: string): Promise<void> {
    const product = await this.productModel.findOne({
      _id: productId,
      vendorId,
    });

    if (!product) {
      throw new NotFoundException('Product not found or access denied');
    }

    // Remove from vendor's products array
    await this.vendorModel.findByIdAndUpdate(vendorId, {
      $pull: { products: productId },
    });

    // Delete product
    await this.productModel.findByIdAndDelete(productId);
  }

  async getVendorProducts(
    vendorId: string,
    filters?: ProductFilters,
  ): Promise<{
    products: ProductDocument[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    const query: any = { vendorId };

    if (filters?.category) {
      query.category = new RegExp(filters.category, 'i');
    }

    if (filters?.status) {
      query.status = filters.status;
    }

    if (filters?.minPrice || filters?.maxPrice) {
      query.price = {};
      if (filters.minPrice) query.price.$gte = filters.minPrice;
      if (filters.maxPrice) query.price.$lte = filters.maxPrice;
    }

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      this.productModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.productModel.countDocuments(query),
    ]);

    return {
      products,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getProductById(productId: string): Promise<ProductDocument> {
    const product = await this.productModel
      .findById(productId)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .lean();

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    // Increment view count
    await this.incrementProductView(productId);

    return product;
  }

  async incrementProductView(productId: string): Promise<void> {
    await this.productModel.updateOne(
      { _id: productId },
      { $inc: { 'metadata.views': 1 } },
    );
  }

  async incrementProductClick(productId: string): Promise<void> {
    await this.productModel.updateOne(
      { _id: productId },
      { $inc: { 'metadata.clicks': 1 } },
    );
  }

  async incrementProductSearch(productId: string): Promise<void> {
    await this.productModel.updateOne(
      { _id: productId },
      { $inc: { 'metadata.searches': 1 } },
    );
  }

  async getTrendingProducts(limit: number = 20): Promise<ProductDocument[]> {
    return this.productModel
      .find({ status: 'active' })
      .sort({
        'metadata.views': -1,
        'metadata.clicks': -1,
        createdAt: -1,
      })
      .limit(limit)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .lean();
  }

  async getRecentProducts(limit: number = 20): Promise<ProductDocument[]> {
    return this.productModel
      .find({ status: 'active' })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .lean();
  }

  async getFeaturedProducts(limit: number = 10): Promise<ProductDocument[]> {
    // Featured products from verified vendors with high ratings
    return this.productModel
      .find({
        status: 'active',
        'vendorId.verified': true,
        'vendorId.rating': { $gte: 4.0 },
      })
      .sort({
        'metadata.views': -1,
        'vendorId.rating': -1,
      })
      .limit(limit)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .lean();
  }

  async getProductsByCategory(
    category: string,
    limit: number = 20,
  ): Promise<ProductDocument[]> {
    return this.productModel
      .find({
        category: new RegExp(category, 'i'),
        status: 'active',
      })
      .sort({ 'metadata.views': -1, createdAt: -1 })
      .limit(limit)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .lean();
  }

  async getRelatedProducts(
    productId: string,
    limit: number = 10,
  ): Promise<ProductDocument[]> {
    const product = await this.productModel.findById(productId);
    if (!product) return [];

    return this.productModel
      .find({
        _id: { $ne: productId },
        $or: [
          { category: product.category },
          { tags: { $in: product.tags.slice(0, 5) } },
        ],
        status: 'active',
      })
      .sort({ 'metadata.views': -1 })
      .limit(limit)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .lean();
  }

  async getProductAnalytics(productId: string, vendorId: string): Promise<any> {
    const product = await this.productModel.findOne({
      _id: productId,
      vendorId,
    });

    if (!product) {
      throw new NotFoundException('Product not found or access denied');
    }

    // Calculate basic metrics
    const totalEngagement = product.metadata.views + product.metadata.clicks;
    const conversionRate =
      product.metadata.views > 0
        ? ((product.metadata.clicks / product.metadata.views) * 100).toFixed(2)
        : 0;

    return {
      productId,
      name: product.name,
      metrics: {
        views: product.metadata.views,
        clicks: product.metadata.clicks,
        searches: product.metadata.searches,
        totalEngagement,
        conversionRate: parseFloat(conversionRate),
      },
      performance: {
        viewsRank: await this.getProductRank(productId, 'metadata.views'),
        categoryRank: await this.getProductCategoryRank(
          productId,
          product.category,
        ),
      },
      createdAt: product.createdAt,
      lastUpdated: product.updatedAt,
    };
  }

  private async getProductRank(
    productId: string,
    sortField: string,
  ): Promise<number> {
    const higherRanked = await this.productModel.countDocuments({
      [sortField]: {
        $gt: await this.productModel.findById(productId).select(sortField),
      },
    });
    return higherRanked + 1;
  }

  private async getProductCategoryRank(
    productId: string,
    category: string,
  ): Promise<number> {
    const product = await this.productModel.findById(productId);
    const higherRanked = await this.productModel.countDocuments({
      category,
      'metadata.views': { $gt: product.metadata.views },
    });
    return higherRanked + 1;
  }

  async bulkUpdateProductStatus(
    vendorId: string,
    productIds: string[],
    status: 'active' | 'inactive' | 'pending',
  ): Promise<{ updated: number; errors: string[] }> {
    const errors: string[] = [];
    let updated = 0;

    for (const productId of productIds) {
      try {
        const result = await this.productModel.updateOne(
          { _id: productId, vendorId },
          { status },
        );
        if (result.modifiedCount > 0) updated++;
      } catch (error) {
        errors.push(`Failed to update product ${productId}: ${error.message}`);
      }
    }

    return { updated, errors };
  }
}
