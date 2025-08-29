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
