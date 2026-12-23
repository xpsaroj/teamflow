import { Injectable } from '@nestjs/common';

const developmentAccessKey = 'development-only-teamflow-access-key-v1';
const developmentRefreshKey = 'development-only-teamflow-refresh-key-v1';
const developmentResetKey = 'development-only-teamflow-reset-key-v1';

export const tokenIssuer = 'teamflow';
export const tokenAudience = 'teamflow-web';

function duration(value: string, name: string, maximum: number): number {
  const match = /^(\d{1,6})([smhd])$/.exec(value);
  const scale = { s: 1, m: 60, h: 3600, d: 86400 };
  const unit = match?.[2] as keyof typeof scale | undefined;
  const seconds = unit ? Number(match?.[1]) * scale[unit] : 0;

  if (seconds < 1 || seconds > maximum) {
    throw new Error(
      `${name} must be a positive duration at most ${String(maximum)} seconds`,
    );
  }
  return seconds;
}

function signingKey(
  name: string,
  fallback: string,
  production: boolean,
): string {
  const key = process.env[name] || (production ? '' : fallback);
  if (production && !/^[0-9a-f]{64}$/i.test(key)) {
    throw new Error(
      `${name} must contain 32 random bytes encoded as hexadecimal`,
    );
  }
  return key;
}

@Injectable()
export class AuthConfig {
  readonly production = process.env.NODE_ENV === 'production';
  readonly origin = this.readOrigin();
  readonly secureCookies = this.origin.startsWith('https://');
  readonly cookiePrefix = this.secureCookies ? '__Host-teamflow-' : 'teamflow-';
  readonly accessDomain = this.readAccessDomain();
  readonly accessCookie = this.accessDomain
    ? '__Secure-teamflow-access'
    : this.cookiePrefix + 'access';
  readonly accessSecret = signingKey(
    'JWT_ACCESS_SECRET',
    developmentAccessKey,
    this.production,
  );
  readonly refreshSecret = signingKey(
    'JWT_REFRESH_SECRET',
    developmentRefreshKey,
    this.production,
  );
  readonly resetSecret = signingKey(
    'PASSWORD_RESET_SECRET',
    developmentResetKey,
    this.production,
  );
  readonly accessSeconds = duration(
    process.env.ACCESS_TOKEN_TTL || '15m',
    'ACCESS_TOKEN_TTL',
    900,
  );
  readonly refreshSeconds = duration(
    process.env.REFRESH_TOKEN_TTL || '30d',
    'REFRESH_TOKEN_TTL',
    90 * 86400,
  );

  constructor() {
    if (
      new Set([this.accessSecret, this.refreshSecret, this.resetSecret])
        .size !== 3
    ) {
      throw new Error('Authentication secrets must be different');
    }
  }

  // Only a dedicated frontend and its direct api child may share access.
  // Never accept an independently supplied parent cookie domain.
  private readAccessDomain(): string | undefined {
    const api = process.env.PUBLIC_API_URL;
    if (!api) return undefined;
    const web = new URL(this.origin);
    if (
      !this.secureCookies ||
      web.port ||
      web.hostname.split('.').length < 3 ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(web.hostname) ||
      api !== 'https://api.' + web.hostname
    ) {
      throw new Error(
        'PUBLIC_API_URL must be https://api.<dedicated web hostname>',
      );
    }
    return web.hostname;
  }

  private readOrigin(): string {
    const webUrl = process.env.WEB_URL || 'http://localhost:3000';
    const url = URL.parse(webUrl);
    if (
      !url ||
      !['http:', 'https:'].includes(url.protocol) ||
      webUrl !== url.origin ||
      (this.production && url.protocol !== 'https:') ||
      (process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== url.origin)
    ) {
      throw new Error(
        'WEB_URL and CORS_ORIGIN must match the exact web origin, with HTTPS in production',
      );
    }
    return url.origin;
  }
}
