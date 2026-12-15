import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const port = Number(process.env.PORT ?? '4000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
  const origin = new URL(corsOrigin);
  if (
    !['http:', 'https:'].includes(origin.protocol) ||
    origin.origin !== corsOrigin
  ) {
    throw new Error(
      'CORS_ORIGIN must be an HTTP or HTTPS origin without a trailing slash',
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestFactory accepts options as a plain object.
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
  });
  app.use(helmet());
  app.enableCors({ origin: corsOrigin, credentials: true });
  app.setGlobalPrefix('api');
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
