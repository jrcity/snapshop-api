import { Injectable } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import * as sharp from 'sharp';

@Injectable()
export class CloudinaryService {
  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'demo',
      api_key: process.env.CLOUDINARY_API_KEY || '123456',
      api_secret: process.env.CLOUDINARY_API_SECRET || 'secret',
    });
  }

  async uploadImage(file: Express.Multer.File): Promise<string> {
    // Optimize image before upload
    const optimizedBuffer = await sharp(file.buffer)
      .resize(800, 800, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();

    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: 'snapmart',
            resource_type: 'image',
            transformation: [
              { width: 800, height: 800, crop: 'limit' },
              { quality: 'auto:good' },
            ],
          },
          (error, result) => {
            if (error) {
              // For demo, return a placeholder URL if Cloudinary fails
              resolve('https://via.placeholder.com/400');
            } else {
              resolve(result.secure_url);
            }
          },
        )
        .end(optimizedBuffer);
    });
  }
}
