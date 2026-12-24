process.env.TZ = 'UTC';

import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as dns from 'dns';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';
import { corsOriginValidator } from './common/utils/cors.util';

// Force IPv4 first to prevent IPv6 ENETUNREACH errors on Render/Docker environments
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  const port = configService.get<number>('port', 3000);
  const apiPrefix = configService.get<string>('apiPrefix', 'api');

  // Enable CORS with strict origin allowlist
  app.enableCors({
    origin: corsOriginValidator,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  });

  // Global API prefix
  app.setGlobalPrefix(apiPrefix);

  // Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global Exception Filter
  app.useGlobalFilters(new AllExceptionsFilter());

  // Global Transform Response Interceptor
  app.useGlobalInterceptors(new TransformResponseInterceptor());

  // Swagger API Documentation Setup
  const config = new DocumentBuilder()
    .setTitle('Vivah Bandhan Backend API')
    .setDescription(
      'Vivah Bandhan Matrimonial Platform API with isolated Admin Authentication and Role Management',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter your Admin Bearer token',
        in: 'header',
      },
      'admin-jwt',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter your User Bearer token',
        in: 'header',
      },
      'user-jwt',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter your Vendor Bearer token',
        in: 'header',
      },
      'vendor-jwt',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port, '0.0.0.0');
  logger.log(`====================================================`);
  logger.log(` Vivah Bandhan API is running on: http://0.0.0.0:${port}/${apiPrefix}`);
  logger.log(` Swagger Documentation:           http://0.0.0.0:${port}/api/docs`);
  logger.log(`====================================================`);
}

bootstrap();
