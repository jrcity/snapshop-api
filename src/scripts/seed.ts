import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { getModelToken } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);

  const vendorModel = app.get(getModelToken('Vendor'));
  const productModel = app.get(getModelToken('Product'));

  // Create demo vendors
  const vendors = [
    {
      businessName: 'TechHub Lagos',
      email: 'techhub@demo.com',
      password: await bcrypt.hash('demo123', 10),
      phoneNumber: '+2348012345678',
      whatsappNumber: '+2348012345678',
      location: { state: 'Lagos', city: 'Ikeja' },
      verified: true,
      rating: 4.5,
    },
    {
      businessName: 'Fashion Palace',
      email: 'fashion@demo.com',
      password: await bcrypt.hash('demo123', 10),
      phoneNumber: '+2348087654321',
      whatsappNumber: '+2348087654321',
      location: { state: 'Lagos', city: 'Lekki' },
      verified: true,
      rating: 4.8,
    },
  ];

  const createdVendors = await vendorModel.insertMany(vendors);
}
