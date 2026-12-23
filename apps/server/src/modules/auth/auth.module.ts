import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthConfig } from '../../config/auth';
import { ObjectStorageModule } from '../../storage/object-storage.module';
import { DatabaseModule } from '../../database/database.module';
import { PasswordResetQueue } from '../../queues/password-reset.queue';
import { RedisModule } from '../../redis/redis.module';
import { AccessGuard, AccessStrategy } from './access.strategy';
import { AccountService } from './account.service';
import { AuthCookies } from './auth-cookies';
import { AuthRateLimit } from './auth-rate-limit';
import { AuthTokens } from './auth-tokens';
import { AuthController } from './auth.controller';
import { EmailVerification } from './email-verification';
import { PasswordResetService } from './password-reset.service';
import { SessionService } from './session.service';

@Module({
  imports: [
    DatabaseModule,
    ObjectStorageModule,
    RedisModule,
    PassportModule,
    JwtModule.register({}),
  ],
  controllers: [AuthController],
  providers: [
    AuthConfig,
    AccessStrategy,
    AccessGuard,
    AccountService,
    EmailVerification,
    AuthCookies,
    AuthRateLimit,
    AuthTokens,
    PasswordResetQueue,
    PasswordResetService,
    SessionService,
  ],
  exports: [
    AccessGuard,
    AuthConfig,
    AuthCookies,
    AuthRateLimit,
    AuthTokens,
    SessionService,
  ],
})
export class AuthModule {}
