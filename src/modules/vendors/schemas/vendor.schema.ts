import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type VendorDocument = Vendor & Document;

@Schema({ timestamps: true })
export class Vendor {
  @Prop({ required: true, unique: true })
  businessName: string;

  @Prop({ required: true })
  phoneNumber: string;

  @Prop({ required: true })
  whatsappNumber: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: true })
  password: string;

  @Prop({ default: false })
  verified: boolean;

  @Prop({ default: 0, min: 0, max: 5 })
  rating: number;

  @Prop({
    type: {
      state: String,
      city: String,
      address: String,
    },
    required: true,
  })
  location: {
    state: string;
    city: string;
    address?: string;
  };

  @Prop({
    type: {
      plan: {
        type: String,
        enum: ['free', 'basic', 'premium'],
        default: 'free',
      },
      expiresAt: Date,
    },
    default: { plan: 'free' },
  })
  subscription: {
    plan: string;
    expiresAt?: Date;
  };

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Product' }], default: [] })
  products: Types.ObjectId[];
}

export const VendorSchema = SchemaFactory.createForClass(Vendor);
