import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { DatabaseService } from '../../database/database.service';
import { userAvatars, users } from '../../database/schema';
import { ObjectStorage } from '../../storage/object-storage';
import { Uploads } from '../../storage/uploads';
import {
  lockInvitationInbox,
  notifyPendingInvitations,
} from '../invitations/invitation-notifications';
import { lockAccount, publicUser } from './auth-data';
import {
  type ChangePasswordDto,
  type LoginDto,
  type RegisterDto,
} from './auth.dto';
import { consumeResetTokens, hashPassword, passwordMatches } from './passwords';
import { consumeProof } from './email-verification';
import { SessionService } from './session.service';

function supportedImage(buffer: Buffer): boolean {
  return (
    buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    (buffer.toString('latin1', 0, 4) === 'RIFF' &&
      buffer.toString('latin1', 8, 12) === 'WEBP')
  );
}

@Injectable()
export class AccountService {
  constructor(
    private readonly database: DatabaseService,
    private readonly sessions: SessionService,
    private readonly storage: ObjectStorage,
    private readonly uploads: Uploads,
  ) {}

  async register(input: RegisterDto, userAgent?: string) {
    const passwordHash = await hashPassword(input.password);
    return this.database.db.transaction(async (tx) => {
      await lockInvitationInbox(tx, input.email);
      await consumeProof(tx, input.email, input.token, false);
      const [user] = await tx
        .insert(users)
        .values({
          name: input.name,
          email: input.email,
          emailVerifiedAt: new Date(),
          passwordHash,
        })
        .onConflictDoNothing({ target: users.email })
        .returning(publicUser);
      if (!user)
        throw new ConflictException('Registration could not be completed');
      await notifyPendingInvitations(tx, user);
      const tokens = await this.sessions.issue(tx, user.id, userAgent);
      return { user, tokens };
    });
  }

  async login(input: LoginDto, userAgent?: string) {
    const [candidate] = await this.database.db
      .select()
      .from(users)
      .where(eq(users.email, input.email));
    if (
      !(await passwordMatches(input.password, candidate?.passwordHash)) ||
      !candidate
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.database.db.transaction(async (tx) => {
      if (!candidate.emailVerifiedAt)
        await lockInvitationInbox(tx, input.email);
      const account = await lockAccount(tx, candidate.id);
      if (!account || account.passwordHash !== candidate.passwordHash) {
        throw new UnauthorizedException('Invalid email or password');
      }
      if (!account.emailVerifiedAt) {
        if (!input.token) return null;
        await consumeProof(tx, account.email, input.token, true);
        await tx
          .update(users)
          .set({ emailVerifiedAt: new Date() })
          .where(eq(users.id, account.id));
        await this.sessions.revokeInTransaction(tx, account.id);
      } else if (input.token) {
        throw new BadRequestException(
          'This email has already been verified. Sign in with your password.',
        );
      }
      const tokens = await this.sessions.issue(tx, account.id, userAgent);
      const { id, email, name, avatarUrl } = account;
      return { user: { id, email, name, avatarUrl }, tokens };
    });
  }

  async profile(userId: string) {
    const [user] = await this.database.db
      .select(publicUser)
      .from(users)
      .where(eq(users.id, userId));
    if (!user) throw new UnauthorizedException();
    return user;
  }

  async updateName(userId: string, name: string) {
    const [user] = await this.database.db
      .update(users)
      .set({ name })
      .where(eq(users.id, userId))
      .returning(publicUser);
    if (!user) throw new UnauthorizedException();
    return user;
  }

  async changePassword(
    userId: string,
    input: ChangePasswordDto,
  ): Promise<void> {
    const [candidate] = await this.database.db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId));
    if (
      !candidate ||
      !(await passwordMatches(input.currentPassword, candidate.passwordHash))
    ) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const passwordHash = await hashPassword(input.password);

    await this.database.db.transaction(async (tx) => {
      const account = await lockAccount(tx, userId);
      if (!account || account.passwordHash !== candidate.passwordHash) {
        throw new UnauthorizedException('Current password is incorrect');
      }
      await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
      await consumeResetTokens(tx, userId);
      await this.sessions.revokeInTransaction(tx, userId);
    });
  }

  async avatar(userId: string): Promise<Buffer> {
    const [avatar] = await this.database.db
      .select({ objectKey: userAvatars.objectKey })
      .from(userAvatars)
      .where(eq(userAvatars.userId, userId));
    if (!avatar) throw new NotFoundException();
    return this.storage.get(avatar.objectKey, 262144);
  }

  async updateAvatar(
    userId: string,
    file: Pick<Express.Multer.File, 'buffer'> | undefined,
  ) {
    if (!file || !supportedImage(file.buffer)) {
      throw new BadRequestException('Choose a valid JPEG, PNG, or WebP image');
    }
    let image: Buffer;
    try {
      const input = sharp(file.buffer, { limitInputPixels: 16_000_000 });
      const metadata = await input.metadata();
      if (
        !['jpeg', 'png', 'webp'].includes(metadata.format) ||
        (metadata.pages ?? 1) > 1
      ) {
        throw new Error('Unsupported image format');
      }
      image = await input
        .autoOrient()
        .resize(320, 320, { fit: 'cover' })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Choose a valid JPEG, PNG, or WebP image');
    }

    if (image.length > 262144)
      throw new BadRequestException('Choose a smaller profile image');
    const objectKey = await this.uploads.reserve('avatars');
    return this.database.db.transaction(async (tx) => {
      if (!(await lockAccount(tx, userId))) throw new UnauthorizedException();
      await this.uploads.write(tx, objectKey, image, 'image/webp');
      await tx
        .insert(userAvatars)
        .values({ userId, objectKey })
        .onConflictDoUpdate({
          target: userAvatars.userId,
          set: { objectKey, updatedAt: new Date() },
        });
      const [user] = await tx
        .update(users)
        .set({
          avatarUrl: `/api/auth/avatar?v=${String(Date.now())}`,
        })
        .where(eq(users.id, userId))
        .returning(publicUser);
      return user;
    });
  }

  async removeAvatar(userId: string) {
    return this.database.db.transaction(async (tx) => {
      if (!(await lockAccount(tx, userId))) throw new UnauthorizedException();
      await tx.delete(userAvatars).where(eq(userAvatars.userId, userId));
      const [user] = await tx
        .update(users)
        .set({ avatarUrl: null })
        .where(eq(users.id, userId))
        .returning(publicUser);
      return user;
    });
  }
}
