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
      ...this.accessOptions(),
      maxAge: this.config.accessSeconds * 1000,
    });
    // SSR can initiate renewal without receiving the long-lived credential.
    if (this.config.accessDomain) {
      response.cookie('__Secure-teamflow-session', '1', {
        ...this.accessOptions(),
        expires: tokens.expiresAt,
      });
    }
    response.cookie(this.name('refresh'), tokens.refreshToken, {
      ...this.options(),
      expires: tokens.expiresAt,
    });
  }

  clear(response: Response): void {
    response.clearCookie(this.name('access'), this.accessOptions());
    if (this.config.accessDomain)
      response.clearCookie('__Secure-teamflow-session', this.accessOptions());
    response.clearCookie(this.name('refresh'), this.options());
  }

  private name(token: string): string {
    return token === 'access'
      ? this.config.accessCookie
      : this.config.cookiePrefix + token;
  }

  private accessOptions(): CookieOptions {
    return { ...this.options(), domain: this.config.accessDomain };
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
