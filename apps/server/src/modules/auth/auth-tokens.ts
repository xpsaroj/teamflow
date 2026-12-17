import { createHash, createHmac, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';
import { AuthConfig, tokenAudience, tokenIssuer } from '../../config/auth';

export function tokenDigest(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function resetToken(id: string, secret: string): string {
  return `${id}.${createHmac('sha256', secret).update(id).digest('base64url')}`;
}

export type Principal = {
  userId: string;
  familyId: string;
};

type TokenUse = 'access' | 'refresh';

export function tokenClaims(payload: unknown, use: TokenUse): Principal | null {
  if (
    typeof payload !== 'object' ||
    !payload ||
    !('use' in payload) ||
    payload.use !== use ||
    !('sub' in payload) ||
    typeof payload.sub !== 'string' ||
    !isUUID(payload.sub) ||
    !('sid' in payload) ||
    typeof payload.sid !== 'string' ||
    !isUUID(payload.sid)
  ) {
    return null;
  }

  return { userId: payload.sub, familyId: payload.sid };
}

@Injectable()
export class AuthTokens {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AuthConfig,
  ) {}

  issue(principal: Principal, expiresAt: Date) {
    const identity = { sub: principal.userId, sid: principal.familyId };
    const common = {
      algorithm: 'HS256',
      issuer: tokenIssuer,
      audience: tokenAudience,
    } as const;
    const accessToken = this.jwt.sign(
      { ...identity, use: 'access' },
      {
        ...common,
        secret: this.config.accessSecret,
        expiresIn: this.config.accessSeconds,
      },
    );
    const refreshToken = this.jwt.sign(
      {
        ...identity,
        use: 'refresh',
        jti: randomUUID(),
        exp: Math.floor(expiresAt.getTime() / 1000),
      },
      { ...common, secret: this.config.refreshSecret },
    );
    return { accessToken, refreshToken, expiresAt };
  }

  readAccess(token: string): (Principal & { expiresAt: number }) | null {
    try {
      const payload = this.jwt.verify<{ exp?: unknown }>(token, {
        secret: this.config.accessSecret,
        algorithms: ['HS256'],
        issuer: tokenIssuer,
        audience: tokenAudience,
      });
      const principal = tokenClaims(payload, 'access');
      if (
        !principal ||
        typeof payload.exp !== 'number' ||
        !Number.isFinite(payload.exp)
      )
        return null;
      return { ...principal, expiresAt: payload.exp * 1000 };
    } catch {
      return null;
    }
  }

  readRefresh(token: string): Principal | null {
    try {
      const payload = this.jwt.verify<object>(token, {
        secret: this.config.refreshSecret,
        algorithms: ['HS256'],
        issuer: tokenIssuer,
        audience: tokenAudience,
      });
      return tokenClaims(payload, 'refresh');
    } catch {
      return null;
    }
  }
}

export type IssuedTokens = ReturnType<AuthTokens['issue']>;
