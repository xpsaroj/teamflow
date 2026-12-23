import { ConsoleLogger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AuthConfig } from './config/auth';
import { DatabaseModule } from './database/database.module';
import { DeadlineWorker } from './queues/deadline.worker';
import { InvitationEmailWorker } from './queues/invitation-email.worker';
import { MailSender } from './queues/mail-sender';
import { PasswordResetWorker } from './queues/password-reset.worker';
import { ObjectStorageModule } from './storage/object-storage.module';
import { UploadCleanup } from './storage/upload-cleanup';
import { VerificationWorker } from './queues/verification.worker';
import { WorkerHealth } from './queues/worker-health';

@Module({
  imports: [DatabaseModule, ObjectStorageModule],
  providers: [
    AuthConfig,
    MailSender,
    PasswordResetWorker,
    InvitationEmailWorker,
    VerificationWorker,
    DeadlineWorker,
    WorkerHealth,
    UploadCleanup,
  ],
})
class WorkerModule {}

async function bootstrap(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestFactory accepts options as a plain object.
  const worker = await NestFactory.createApplicationContext(WorkerModule, {
    abortOnError: false,
    logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
  });
  worker.enableShutdownHooks();
}

void bootstrap().catch((error: unknown) => {
  new ConsoleLogger('Worker').error(
    error instanceof Error ? error.message : 'Worker startup failed',
  );
  process.exitCode = 1;
});
