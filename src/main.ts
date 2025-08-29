import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import * as compression from 'compression';
import * as helmet from 'helmet';
import { ConfigService } from '@nestjs/config';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  const port = configService.get<number>('PORT');
  const frontendUrl = configService.get<string>('FRONTEND_URL');
  const frontendAltUrl = configService.get<string>('FRONTEND_ALT_URL');
  const liveFrontendUrl = configService.get<string>('LIVE_FRONTEND_URL');

  // Security middleware
  app.use(helmet());
  app.use(compression());

  app.enableCors({
    origin: [frontendUrl, frontendAltUrl, liveFrontendUrl],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  // Global validation with detailed error messages
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors) => {
        const messages = errors.map((error) =>
          Object.values(error.constraints!).join(', '),
        );
        return new Error(`Validation failed: ${messages.join('; ')}`);
      },
    }),
  );

  // Swagger Documentation
  const config = new DocumentBuilder()
    .setTitle('SnapShop API')
    .setDescription(
      'Visual-first e-commerce API for Nigeria - Find products by image, discover local vendors',
    )
    .setVersion('1.0')
    .addServer('http://localhost:3333', 'Development')
    .addServer('https://api.snapmart.ng', 'Production')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Enter your JWT token',
    })
    .addTag('Search', 'Image and text-based product search')
    .addTag('Vendors', 'Vendor management and authentication')
    .addTag('Products', 'Product catalog management')
    .addTag('Analytics', 'Business insights and metrics')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  await app.listen(port!);
  logger.log(`🚀 Server running on http://localhost:${port}`);
  logger.log(`📚 Swagger docs: http://localhost:${port}/api`);
  logger.log(`🔍 Health check: http://localhost:${port}/health`);
}

bootstrap().catch((error) => {
  console.error('Failed to start application:', error);
  process.exit(1);
});
