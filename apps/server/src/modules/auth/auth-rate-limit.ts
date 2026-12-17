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

@Injectable()
export class AuthRateLimit {
  constructor(private readonly redis: RedisService) {}

  async check(
    request: Request,
    action: keyof typeof perIdentity | 'refresh',
    identity?: string,
  ): Promise<void> {
    // The socket address is trusted even when an upstream proxy forwards client-controlled headers.
    const socketAddress = request.socket.remoteAddress ?? 'unknown';
    await this.consume(
      `socket:${action}:${tokenDigest(socketAddress)}`,
      300,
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
