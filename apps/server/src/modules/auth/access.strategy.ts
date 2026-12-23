import {
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard, PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import { AuthConfig, tokenAudience, tokenIssuer } from '../../config/auth';
import { AuthCookies } from './auth-cookies';
import { tokenClaims, type Principal } from './auth-tokens';
import { SessionService } from './session.service';

@Injectable()
export class AccessStrategy extends PassportStrategy(Strategy, 'access') {
  constructor(
    config: AuthConfig,
    cookies: AuthCookies,
    private readonly sessions: SessionService,
  ) {
    super({
      jwtFromRequest: (request: Request) =>
        cookies.read(request, 'access') ?? null,
      secretOrKey: config.accessSecret,
      algorithms: ['HS256'],
      issuer: tokenIssuer,
      audience: tokenAudience,
      ignoreExpiration: false,
    });
  }

  async validate(payload: unknown): Promise<Principal> {
    const principal = tokenClaims(payload, 'access');
    if (!principal || !(await this.sessions.active(principal))) {
      throw new UnauthorizedException();
    }
    return principal;
  }
}

@Injectable()
export class AccessGuard extends AuthGuard('access') {
  constructor(private readonly cookies: AuthCookies) {
    super();
  }

  override handleRequest<T>(
    error: unknown,
    user: T | false,
    _info: unknown,
    context: ExecutionContext,
  ): T {
    if (error instanceof Error) {
      if (!(error instanceof UnauthorizedException)) throw error;
    }
    if (!user) {
      throw new UnauthorizedException({
        code: this.cookies.read(
          context.switchToHttp().getRequest<Request>(),
          'refresh',
        )
          ? 'SESSION_RENEWABLE'
          : 'SESSION_REQUIRED',
        message: 'Your session has expired',
      });
    }
    return user;
  }
}

export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user: Principal }>();
    return request.user;
  },
);
