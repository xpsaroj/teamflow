import { Injectable } from '@nestjs/common';
import { parse } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';
import { AuthConfig } from '../../config/auth';
import type { IssuedTokens } from './auth-tokens';

@Injectable()
export class AuthCookies {
  constructor(private readonly config: AuthConfig) {}

  read(
    request: Pick<Request, 'headers'>,
    token: 'access' | 'refresh',
  ): string | undefined {
    const value = parse(request.headers.cookie ?? '')[this.name(token)];
    return value && value.length <= 2048 ? value : undefined;
  }

  write(response: Response, tokens: IssuedTokens): void {
    response.cookie(this.name('access'), tokens.accessToken, {
      ...this.options(),
      maxAge: this.config.accessSeconds * 1000,
    });
    response.cookie(this.name('refresh'), tokens.refreshToken, {
      ...this.options(),
      expires: tokens.expiresAt,
    });
  }

  clear(response: Response): void {
    response.clearCookie(this.name('access'), this.options());
    response.clearCookie(this.name('refresh'), this.options());
  }

  private name(token: string): string {
    return this.config.cookiePrefix + token;
  }

  private options(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.secureCookies,
      sameSite: 'lax',
      path: '/',
    };
  }
}
