import { ConsoleLogger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { AppModule } from './app.module';
import { AuthConfig } from './config/auth';
import { observeHttp } from './metrics/api-metrics';
import { RealtimeAdapter } from './realtime/realtime.adapter';

async function bootstrap() {
  const port = Number(process.env.PORT ?? '4000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestFactory accepts options as a plain object.
  const app = await NestFactory.create(AppModule, {
    abortOnError: false,
    logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
  });
  const { origin, production, cookiePrefix } = app.get(AuthConfig);
  app.useWebSocketAdapter(new RealtimeAdapter(app, origin));
  app.use(observeHttp);
  // Local HTTP origins cannot serve Swagger assets over HTTPS.
  app.use(
    helmet({
      contentSecurityPolicy: origin.startsWith('https://')
        ? true
        : { directives: { upgradeInsecureRequests: null } },
    }),
  );
  app.enableCors({
    origin,
    credentials: true,
    maxAge: 600,
    allowedHeaders: ['Content-Type', 'X-Teamflow-CSRF'],
  });
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (request.path.startsWith('/api/'))
      response.setHeader('Cache-Control', 'no-store');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      (request.get('origin') !== origin ||
        request.get('x-teamflow-csrf') !== '1')
    ) {
      response.status(403).json({
        success: false,
        statusCode: 403,
        message: 'Request origin or CSRF header is invalid',
      });
      return;
    }
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.setGlobalPrefix('api');
  if (!production) {
    const { setupOpenApi } = await import('./common/openapi.js');
    setupOpenApi(app, cookiePrefix);
  }
  app.enableShutdownHooks();
  await app.listen(port, '0.0.0.0');
}

void bootstrap().catch((error: unknown) => {
  new ConsoleLogger('Bootstrap', {
    json: process.env.NODE_ENV === 'production',
  }).error(
    error instanceof Error ? error.message : 'Application startup failed',
  );
  process.exitCode = 1;
});
