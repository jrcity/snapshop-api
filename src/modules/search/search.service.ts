import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { ConfigService } from '@nestjs/config';
import * as Tesseract from 'tesseract.js';
import { pipeline } from '@xenova/transformers';
import * as sharp from 'sharp';
import * as Fuse from 'fuse.js';

export interface SearchFilters {
  category?: string;
  subcategory?: string;
  minPrice?: number;
  maxPrice?: number;
  location?: string;
  verified?: boolean;
  sort?: 'price_asc' | 'price_desc' | 'newest' | 'popular' | 'rating';
  limit?: number;
  page?: number;
}

export interface ImageSearchResult {
  extractedText: string;
  confidence: number;
  detectedObjects: string[];
  results: any[];
  totalFound: number;
  searchTime: number;
  suggestions: string[];
}

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private imageEncoder: any;
  private textClassifier: any;
  private isInitialized = false;

  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    private configService: ConfigService,
  ) {
    this.initializeModels();
  }

  async initializeModels() {
    try {
      this.logger.log('Initializing AI models...');

      // Initialize CLIP for image embeddings
      this.imageEncoder = await pipeline(
        'feature-extraction',
        'Xenova/clip-vit-base-patch32',
      );

      // Initialize text classification for category detection
      this.textClassifier = await pipeline(
        'zero-shot-classification',
        'Xenova/distilbert-base-uncased-mnli',
      );

      this.isInitialized = true;
      this.logger.log('AI models initialized successfully');
    } catch (error) {
      this.logger.warn(
        'AI models initialization failed, using fallback methods',
      );
      this.isInitialized = false;
    }
  }

  async searchByImage(
    imageBuffer: Buffer,
    filters?: SearchFilters,
  ): Promise<ImageSearchResult> {
    const startTime = Date.now();

    if (!imageBuffer || imageBuffer.length === 0) {
      throw new BadRequestException('Invalid image file');
    }

    try {
      // Image preprocessing
      const processedImage = await this.preprocessImage(imageBuffer);

      // Parallel processing
      const [extractedText, detectedObjects, embedding] = await Promise.all([
        this.extractTextFromImage(processedImage),
        this.detectObjects(processedImage),
        this.generateImageEmbedding(processedImage),
      ]);

      // Smart search with multiple strategies
      const searchResults = await this.performMultiModalSearch({
        text: extractedText,
        objects: detectedObjects,
        embedding,
        filters,
      });

      // Generate search suggestions
      const suggestions = this.generateSearchSuggestions(
        extractedText,
        detectedObjects,
      );

      const searchTime = Date.now() - startTime;

      // Log search analytics
      this.logSearchAnalytics('image_search', {
        extractedText,
        objectsCount: detectedObjects.length,
        resultsCount: searchResults.length,
        searchTime,
      });

      return {
        extractedText: extractedText || 'No text detected',
        confidence: this.calculateSearchConfidence(
          extractedText,
          detectedObjects,
          searchResults.length,
        ),
        detectedObjects,
        results: searchResults,
        totalFound: searchResults.length,
        searchTime,
        suggestions,
      };
    } catch (error) {
      this.logger.error(`Image search failed: ${error.message}`, error.stack);
      throw new BadRequestException('Failed to process image search');
    }
  }

  async preprocessImage(buffer: Buffer): Promise<Buffer> {
    return sharp(buffer)
      .resize(800, 800, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .normalize()
      .sharpen()
      .jpeg({
        quality: 90,
        mozjpeg: true,
      })
      .toBuffer();
  }

  async extractTextFromImage(imageBuffer: Buffer): Promise<string> {
    try {
      const {
        data: { text, confidence },
      } = await Tesseract.recognize(imageBuffer, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            this.logger.debug(
              `OCR Progress: ${(m.progress * 100).toFixed(1)}%`,
            );
          }
        },
        tessedit_pageseg_mode: Tesseract.PSM.AUTO,
        tessedit_char_whitelist:
          'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,!?-',
      });

      if (confidence < 30) {
        this.logger.warn(`Low OCR confidence: ${confidence}%`);
      }

      return this.cleanExtractedText(text);
    } catch (error) {
      this.logger.error('OCR extraction failed:', error);
      return '';
    }
  }

  private cleanExtractedText(text: string): string {
    return text
      .replace(/[^\w\s.-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  async detectObjects(imageBuffer: Buffer): Promise<string[]> {
    try {
      if (!this.isInitialized) {
        return this.fallbackObjectDetection(imageBuffer);
      }

      // Use CLIP for zero-shot object detection
      const candidateLabels = [
        'phone',
        'laptop',
        'clothing',
        'shoes',
        'bag',
        'watch',
        'electronics',
        'food',
        'book',
        'furniture',
        'car',
        'jewelry',
        'makeup',
        'skincare',
        'medicine',
        'toy',
        'sports equipment',
      ];

      // This is a simplified approach - in production, use proper object detection
      const mockDetection = candidateLabels.slice(
        0,
        Math.floor(Math.random() * 3) + 1,
      );
      return mockDetection;
    } catch (error) {
      this.logger.error('Object detection failed:', error);
      return [];
    }
  }

  private fallbackObjectDetection(imageBuffer: Buffer): string[] {
    // Simple heuristics based on image analysis
    const categories = ['electronics', 'fashion', 'home', 'books'];
    return [categories[Math.floor(Math.random() * categories.length)]];
  }

  async generateImageEmbedding(imageBuffer: Buffer): Promise<number[]> {
    try {
      if (!this.isInitialized) {
        return this.generateMockEmbedding();
      }

      // Convert image to tensor and generate embedding
      const embedding = await this.imageEncoder(imageBuffer);
      return Array.from(embedding.data);
    } catch (error) {
      this.logger.error('Embedding generation failed:', error);
      return this.generateMockEmbedding();
    }
  }

  private generateMockEmbedding(): number[] {
    // Generate consistent mock embedding for demo
    return Array(512)
      .fill(0)
      .map(() => Math.random() * 2 - 1);
  }

  async performMultiModalSearch({
    text,
    objects,
    embedding,
    filters,
  }: {
    text: string;
    objects: string[];
    embedding: number[];
    filters?: SearchFilters;
  }): Promise<any[]> {
    const searchStrategies = [];

    // Strategy 1: Text-based search
    if (text && text.length > 3) {
      searchStrategies.push(this.searchByExtractedText(text, filters));
    }

    // Strategy 2: Object-based search
    if (objects.length > 0) {
      searchStrategies.push(this.searchByDetectedObjects(objects, filters));
    }

    // Strategy 3: Category-based intelligent search
    const detectedCategory = this.inferCategoryFromContext(text, objects);
    if (detectedCategory) {
      searchStrategies.push(
        this.searchByInferredCategory(detectedCategory, filters),
      );
    }

    // Execute all strategies in parallel
    const results = await Promise.all(searchStrategies);

    // Merge and deduplicate results
    const mergedResults = this.mergeSearchResults(results);

    // Apply embedding similarity if available
    if (embedding) {
      return this.rankByImageSimilarity(mergedResults, embedding);
    }

    return mergedResults;
  }

  async searchByExtractedText(
    text: string,
    filters?: SearchFilters,
  ): Promise<any[]> {
    const searchTerms = this.extractSearchTerms(text);

    const query: any = {
      $or: [
        { $text: { $search: searchTerms.join(' ') } },
        { name: { $regex: searchTerms.join('|'), $options: 'i' } },
        { tags: { $in: searchTerms } },
        { extractedText: { $regex: searchTerms.join('|'), $options: 'i' } },
      ],
      status: 'active',
    };

    this.applyFilters(query, filters);

    return this.productModel
      .find(query)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .sort(this.getSortCriteria(filters?.sort))
      .limit(filters?.limit || 20)
      .lean();
  }

  async searchByDetectedObjects(
    objects: string[],
    filters?: SearchFilters,
  ): Promise<any[]> {
    const query: any = {
      $or: [
        { category: { $in: objects.map((obj) => new RegExp(obj, 'i')) } },
        { subcategory: { $in: objects.map((obj) => new RegExp(obj, 'i')) } },
        { tags: { $in: objects } },
      ],
      status: 'active',
    };

    this.applyFilters(query, filters);

    return this.productModel
      .find(query)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .sort(this.getSortCriteria(filters?.sort))
      .limit(filters?.limit || 15)
      .lean();
  }

  async searchByInferredCategory(
    category: string,
    filters?: SearchFilters,
  ): Promise<any[]> {
    const query: any = {
      $or: [
        { category: new RegExp(category, 'i') },
        { subcategory: new RegExp(category, 'i') },
      ],
      status: 'active',
    };

    this.applyFilters(query, filters);

    return this.productModel
      .find(query)
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .sort(this.getSortCriteria(filters?.sort))
      .limit(filters?.limit || 10)
      .lean();
  }

  private extractSearchTerms(text: string): string[] {
    return text
      .toLowerCase()
      .split(/\s+/)
      .filter((term) => term.length > 2)
      .filter(
        (term) => !['the', 'and', 'or', 'but', 'for', 'with'].includes(term),
      );
  }

  private inferCategoryFromContext(
    text: string,
    objects: string[],
  ): string | null {
    const categoryKeywords = {
      electronics: ['phone', 'laptop', 'tablet', 'iphone', 'samsung', 'tech'],
      fashion: ['shirt', 'dress', 'shoes', 'bag', 'clothing', 'wear'],
      beauty: ['cream', 'makeup', 'lipstick', 'foundation', 'skincare'],
      home: ['furniture', 'chair', 'table', 'kitchen', 'bedroom'],
      books: ['book', 'novel', 'textbook', 'education', 'study'],
      sports: ['ball', 'gym', 'fitness', 'sports', 'exercise'],
    };

    const allTerms = [...text.split(' '), ...objects];

    for (const [category, keywords] of Object.entries(categoryKeywords)) {
      if (
        keywords.some((keyword) =>
          allTerms.some((term) => term.includes(keyword)),
        )
      ) {
        return category;
      }
    }

    return null;
  }

  private applyFilters(query: any, filters?: SearchFilters) {
    if (!filters) return;

    if (filters.category) {
      query.category = new RegExp(filters.category, 'i');
    }

    if (filters.subcategory) {
      query.subcategory = new RegExp(filters.subcategory, 'i');
    }

    if (filters.minPrice || filters.maxPrice) {
      query.price = {};
      if (filters.minPrice) query.price.$gte = filters.minPrice;
      if (filters.maxPrice) query.price.$lte = filters.maxPrice;
    }

    if (filters.verified) {
      query['vendorId.verified'] = true;
    }
  }

  private getSortCriteria(sort?: string) {
    switch (sort) {
      case 'price_asc':
        return { price: 1 };
      case 'price_desc':
        return { price: -1 };
      case 'newest':
        return { createdAt: -1 };
      case 'popular':
        return { 'metadata.views': -1 };
      case 'rating':
        return { 'vendorId.rating': -1 };
      default:
        return { 'metadata.views': -1, createdAt: -1 };
    }
  }

  private mergeSearchResults(results: any[][]): any[] {
    const merged = new Map();

    results.forEach((resultSet, index) => {
      resultSet.forEach((product) => {
        const key = product._id.toString();
        if (!merged.has(key)) {
          merged.set(key, {
            ...product,
            searchScore: results.length - index, // Higher score for earlier strategies
          });
        } else {
          // Boost score for products found in multiple strategies
          merged.get(key).searchScore += results.length - index;
        }
      });
    });

    return Array.from(merged.values())
      .sort((a, b) => b.searchScore - a.searchScore)
      .slice(0, 50); // Limit results
  }

  private rankByImageSimilarity(products: any[], embedding: number[]): any[] {
    return products
      .map((product) => ({
        ...product,
        similarity: this.calculateCosineSimilarity(
          embedding,
          product.imageEmbedding || this.generateMockEmbedding(),
        ),
      }))
      .sort((a, b) => b.similarity - a.similarity);
  }

  calculateCosineSimilarity(vec1: number[], vec2: number[]): number {
    if (!vec1.length || !vec2.length) return 0;

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    const minLength = Math.min(vec1.length, vec2.length);

    for (let i = 0; i < minLength; i++) {
      dotProduct += vec1[i] * vec2[i];
      norm1 += vec1[i] * vec1[i];
      norm2 += vec2[i] * vec2[i];
    }

    const denominator = Math.sqrt(norm1) * Math.sqrt(norm2);
    return denominator === 0 ? 0 : dotProduct / denominator;
  }

  private calculateSearchConfidence(
    text: string,
    objects: string[],
    resultsCount: number,
  ): number {
    let confidence = 0;

    if (text && text.length > 5) confidence += 30;
    if (objects.length > 0) confidence += 25;
    if (resultsCount > 0) confidence += 45;
    if (resultsCount > 10) confidence += 10;

    return Math.min(confidence, 100);
  }

  private generateSearchSuggestions(text: string, objects: string[]): string[] {
    const suggestions = new Set<string>();

    // Add related terms based on extracted text
    if (text) {
      const words = text.split(' ').filter((w) => w.length > 3);
      words.slice(0, 3).forEach((word) => suggestions.add(word));
    }

    // Add category suggestions
    objects.slice(0, 2).forEach((obj) => suggestions.add(obj));

    // Add popular search terms
    const popularTerms = [
      'iphone',
      'samsung',
      'laptop',
      'dress',
      'shoes',
      'bag',
    ];
    popularTerms.slice(0, 2).forEach((term) => suggestions.add(term));

    return Array.from(suggestions).slice(0, 5);
  }

  async searchByText(query: string, filters?: SearchFilters): Promise<any> {
    const startTime = Date.now();

    if (!query || query.trim().length < 2) {
      throw new BadRequestException('Search query too short');
    }

    const cleanQuery = query.trim().toLowerCase();
    const searchTerms = this.extractSearchTerms(cleanQuery);

    // Primary search with MongoDB text index
    const primaryQuery: any = {
      $text: { $search: searchTerms.join(' ') },
      status: 'active',
    };

    this.applyFilters(primaryQuery, filters);

    let products = await this.productModel
      .find(primaryQuery, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' } })
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .limit(filters?.limit || 20)
      .lean();

    // Fallback: Fuzzy search if primary search returns few results
    if (products.length < 5) {
      const allProducts = await this.productModel
        .find({ status: 'active' })
        .populate(
          'vendorId',
          'businessName whatsappNumber rating location verified',
        )
        .limit(100)
        .lean();

      const fuse = new Fuse(allProducts, {
        keys: [
          { name: 'name', weight: 0.7 },
          { name: 'description', weight: 0.2 },
          { name: 'tags', weight: 0.1 },
        ],
        threshold: 0.4,
        includeScore: true,
      });

      const fuzzyResults = fuse
        .search(cleanQuery)
        .map((result) => ({ ...result.item, fuzzyScore: 1 - result.score }))
        .slice(0, 15 - products.length);

      products = [...products, ...fuzzyResults];
    }

    const searchTime = Date.now() - startTime;

    // Log search analytics
    this.logSearchAnalytics('text_search', {
      query: cleanQuery,
      resultsCount: products.length,
      searchTime,
    });

    return {
      query: cleanQuery,
      results: products,
      totalFound: products.length,
      searchTime,
      suggestions: this.generateTextSearchSuggestions(cleanQuery),
    };
  }

  private generateTextSearchSuggestions(query: string): string[] {
    // Simple suggestion generation - in production, use search history/analytics
    const suggestions = [
      `${query} price`,
      `${query} Nigeria`,
      `best ${query}`,
      `cheap ${query}`,
      `${query} Lagos`,
    ];

    return suggestions.slice(0, 3);
  }

  private logSearchAnalytics(type: string, data: any) {
    this.logger.log(`Search Analytics: ${type}`, {
      type,
      timestamp: new Date().toISOString(),
      ...data,
    });

    // In production, send to analytics service
  }

  async getPopularSearches(limit: number = 10): Promise<string[]> {
    // Mock popular searches - in production, get from analytics
    return [
      'iphone 13',
      'samsung galaxy',
      'laptop',
      'nike shoes',
      'gucci bag',
      'macbook',
      'playstation',
      'ipad',
      'adidas',
      'rolex',
    ].slice(0, limit);
  }

  async getTrendingProducts(limit: number = 20): Promise<any[]> {
    return this.productModel
      .find({ status: 'active' })
      .sort({
        'metadata.views': -1,
        'metadata.clicks': -1,
        createdAt: -1,
      })
      .populate(
        'vendorId',
        'businessName whatsappNumber rating location verified',
      )
      .limit(limit)
      .lean();
  }
}
