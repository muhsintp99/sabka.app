import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { json, static as serveStatic, urlencoded } from 'express';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const config = app.get(ConfigService);

  mkdirSync(join(process.cwd(), 'uploads', 'reels'), { recursive: true });

  app.use(json({ limit: '25mb' }));
  app.use(urlencoded({ extended: true, limit: '25mb' }));
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const origins = config
    .get<string>('CORS_ORIGINS', 'http://localhost:4042,http://localhost:4043')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origins,
    credentials: true,
  });

  app.use('/uploads', serveStatic(join(process.cwd(), 'uploads')));

  const port = Number(config.get<string>('PORT', '4040'));
  await app.listen(port);
  console.log(`SABKA NestJS API running on http://localhost:${port}/api`);
}

bootstrap();
