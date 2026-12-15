import { BadRequestException } from '@nestjs/common';
import { compare, hash } from 'bcrypt';
import { and, eq, isNull } from 'drizzle-orm';
import { passwordResetTokens } from '../../database/schema';
import type { AuthTransaction } from './auth-data';

const fallbackHash =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5TLI6SsHv2r.pRMS1i3QsV/gfOc6qvK';

function validateByteLength(password: string): void {
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new BadRequestException('Password must be at most 72 UTF-8 bytes');
  }
}

export function hashPassword(password: string): Promise<string> {
  validateByteLength(password);
  return hash(password, 12);
}

export async function passwordMatches(
  password: string,
  savedHash?: string,
): Promise<boolean> {
  validateByteLength(password);
  const valid = await compare(password, savedHash ?? fallbackHash);
  return savedHash !== undefined && valid;
}

export async function consumeResetTokens(
  tx: AuthTransaction,
  userId: string,
): Promise<void> {
  await tx
    .update(passwordResetTokens)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(passwordResetTokens.userId, userId),
        isNull(passwordResetTokens.consumedAt),
      ),
    );
}
