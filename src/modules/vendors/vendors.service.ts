import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Vendor, VendorDocument } from './schemas/vendor.schema';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class VendorsService {
  constructor(
    @InjectModel(Vendor.name) private vendorModel: Model<VendorDocument>,
    private jwtService: JwtService,
  ) {}

  async register(createVendorDto: any): Promise<any> {
    const { email, password, ...vendorData } = createVendorDto;

    // Check if vendor exists
    const existingVendor = await this.vendorModel.findOne({ email });
    if (existingVendor) {
      throw new ConflictException('Email already registered');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create vendor
    const vendor = new this.vendorModel({
      ...vendorData,
      email,
      password: hashedPassword,
    });

    await vendor.save();

    // Generate token
    const token = this.jwtService.sign({
      vendorId: vendor._id,
      email: vendor.email,
    });

    return {
      vendor: {
        id: vendor._id,
        businessName: vendor.businessName,
        email: vendor.email,
        verified: vendor.verified,
      },
      token,
    };
  }

  async login(email: string, password: string): Promise<any> {
    const vendor = await this.vendorModel.findOne({ email });
    if (!vendor) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, vendor.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = this.jwtService.sign({
      vendorId: vendor._id,
      email: vendor.email,
    });

    return {
      vendor: {
        id: vendor._id,
        businessName: vendor.businessName,
        email: vendor.email,
        verified: vendor.verified,
      },
      token,
    };
  }

  async getVendorDashboard(vendorId: string): Promise<any> {
    const vendor = await this.vendorModel
      .findById(vendorId)
      .populate('products')
      .lean();

    // Calculate dashboard metrics
    const totalViews = vendor.products.reduce(
      (sum, p: any) => sum + p.metadata.views,
      0,
    );
    const totalClicks = vendor.products.reduce(
      (sum, p: any) => sum + p.metadata.clicks,
      0,
    );

    return {
      vendor,
      metrics: {
        totalProducts: vendor.products.length,
        totalViews,
        totalClicks,
        conversionRate:
          totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(2) : 0,
      },
    };
  }
}
