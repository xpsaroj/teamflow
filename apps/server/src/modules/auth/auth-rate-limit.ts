import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import {
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request } from 'express';
import { RedisService } from '../../redis/redis.service';
import { tokenDigest } from './auth-tokens';

const increment = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  return count
`;

const perIdentity = {
  login: 12,
  register: 6,
  verification: 5,
  preview: 30,
  forgot: 5,
  reset: 10,
  change: 10,
  avatar: 15,
  invite: 25,
  invitationDecision: 30,
  attachmentUpload: 30,
  attachmentDownload: 90,
  commentWrite: 75,
};

// The tunnel and direct clients can both reach Traefik. Only the edge rule
// can attest a visitor address. Unverified requests share the peer's limit.
export function rateLimitAddress(
  headers: Request['headers'],
  peer: string | undefined,
  secret: string | undefined,
) {
  const origin = headers['x-teamflow-origin'];
  const address = headers['cf-connecting-ip'];
  if (
    secret &&
    typeof origin === 'string' &&
    Buffer.byteLength(origin) === Buffer.byteLength(secret) &&
    timingSafeEqual(Buffer.from(origin), Buffer.from(secret)) &&
    typeof address === 'string' &&
    !address.includes('%') &&
    isIP(address)
  ) {
    return 'visitor:' + address;
  }
  return peer ?? 'unknown';
}

@Injectable()
export class AuthRateLimit {
  private readonly originSecret = process.env.TEAMFLOW_ORIGIN_SECRET;

  constructor(private readonly redis: RedisService) {
    if (this.originSecret && !/^[a-f0-9]{64}$/i.test(this.originSecret)) {
      throw new Error(
        'TEAMFLOW_ORIGIN_SECRET must be 64 hexadecimal characters',
      );
    }
  }

  async check(
    request: Request,
    action: keyof typeof perIdentity | 'refresh',
    identity?: string,
  ): Promise<void> {
    const socketAddress = rateLimitAddress(
      request.headers,
      request.socket.remoteAddress,
      this.originSecret,
    );
    await this.consume(
      `socket:${action}:${tokenDigest(socketAddress)}`,
      action === 'verification' ? 30 : 300,
      60,
    );
    if (identity && action !== 'refresh') {
      await this.consume(
        `identity:${action}:${tokenDigest(identity)}`,
        perIdentity[action],
        900,
      );
    }
  }

  private async consume(
    key: string,
    maximum: number,
    seconds: number,
  ): Promise<void> {
    let count: unknown;
    try {
      count = await this.redis.client.eval(
        increment,
        1,
        `teamflow:auth:${key}`,
        seconds,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Authentication is temporarily unavailable',
      );
    }
    if (typeof count !== 'number' || count > maximum) {
      throw new HttpException(
        'Too many requests. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
