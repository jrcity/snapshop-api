import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ProductDocument = Product & Document;

@Schema({ timestamps: true })
export class Product {
  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true })
  vendorId: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  @Prop()
  description: string;

  @Prop({ required: true })
  price: number;

  @Prop({ type: [String], required: true })
  images: string[];

  @Prop()
  extractedText: string; // OCR result

  @Prop({ type: [Number] })
  imageEmbedding: number[]; // Vector for similarity search

  @Prop({ required: true })
  category: string;

  @Prop()
  subcategory: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ default: 'active', enum: ['active', 'inactive', 'pending'] })
  status: string;

  @Prop({
    type: {
      views: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      searches: { type: Number, default: 0 },
    },
    default: { views: 0, clicks: 0, searches: 0 },
  })
  metadata: {
    views: number;
    clicks: number;
    searches: number;
  };
}

export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({
  name: 'text',
  description: 'text',
  extractedText: 'text',
});
ProductSchema.index({ category: 1, price: 1 });
ProductSchema.index({ vendorId: 1 });
