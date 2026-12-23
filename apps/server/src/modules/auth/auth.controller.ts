import {
  ApiCookieAuth,
  ApiConsumes,
  ApiBody,
  ApiOkResponse,
} from '@nestjs/swagger';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  ForbiddenException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  StreamableFile,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { PasswordResetQueue } from '../../queues/password-reset.queue';
import { AccessGuard, CurrentPrincipal } from './access.strategy';
import { AccountService } from './account.service';
import { AuthCookies } from './auth-cookies';
import { AuthRateLimit } from './auth-rate-limit';
import type { Principal } from './auth-tokens';
import {
  ChangePasswordDto,
  EmailDto,
  LoginDto,
  ProfileDto,
  RegisterDto,
  VerificationDto,
  ResetPasswordDto,
} from './auth.dto';
import { EmailVerification } from './email-verification';
import { PasswordResetService } from './password-reset.service';
import { SessionService } from './session.service';

const ok = <T>(data: T) => ({ success: true, data });

@Controller('auth')
export class AuthController {
  constructor(
    private readonly verification: EmailVerification,
    private readonly accounts: AccountService,
    private readonly sessions: SessionService,
    private readonly cookies: AuthCookies,
    private readonly limits: AuthRateLimit,
    private readonly resetQueue: PasswordResetQueue,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Post('verification')
  @HttpCode(202)
  async requestVerification(@Body() body: EmailDto, @Req() req: Request) {
    await this.limits.check(req, 'verification', body.email);
    await this.verification.request(body.email);
    return ok(null);
  }

  @Post('verification/preview')
  @HttpCode(200)
  async previewVerification(
    @Body() body: VerificationDto,
    @Req() req: Request,
  ) {
    await this.limits.check(req, 'preview', body.token);
    return ok(await this.verification.preview(body.token));
  }

  @Post('register')
  async register(
    @Body() body: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.limits.check(req, 'register', body.token);
    // Reject forged tokens before doing an expensive password hash.
    // The transaction checks the proof again when consuming it.
    const preview = await this.verification.preview(body.token);
    if (preview.email !== body.email || preview.existing)
      throw new BadRequestException(
        'Use the email address that received the link.',
      );
    const result = await this.accounts.register(body, req.get('user-agent'));
    this.cookies.write(res, result.tokens);
    return ok(result.user);
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.limits.check(req, 'login', body.email);
    const result = await this.accounts.login(body, req.get('user-agent'));
    if (!result) {
      await this.requestVerification(body, req);
      throw new ForbiddenException({
        code: 'EMAIL_VERIFICATION_REQUIRED',
        message:
          'Check your inbox for a verification link. Open it and sign in again to verify your email.',
      });
    }
    this.cookies.write(res, result.tokens);
    return ok(result.user);
  }

  @ApiCookieAuth('refresh')
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.limits.check(req, 'refresh');
    const tokens = await this.sessions.rotate(
      this.cookies.read(req, 'refresh'),
    );
    if (!tokens) {
      this.cookies.clear(res);
      throw new UnauthorizedException();
    }
    this.cookies.write(res, tokens);
    return ok(null);
  }

  @ApiCookieAuth('refresh')
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.sessions.logout(this.cookies.read(req, 'refresh'));
    this.cookies.clear(res);
    return ok(null);
  }

  @Post('logout-all')
  @HttpCode(200)
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  async logoutAll(
    @CurrentPrincipal() user: Principal,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.revoke(user.userId);
    this.cookies.clear(res);
    return ok(null);
  }

  @Get('sessions')
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  async listSessions(@CurrentPrincipal() user: Principal) {
    return ok(await this.sessions.list(user));
  }

  @Delete('sessions/:id')
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  async revokeSession(
    @CurrentPrincipal() user: Principal,
    @Param('id', ParseUUIDPipe) familyId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.revoke(user.userId, familyId);
    if (familyId === user.familyId) this.cookies.clear(res);
    return ok(null);
  }

  @Post('forgot-password')
  @HttpCode(202)
  async forgotPassword(@Body() body: EmailDto, @Req() req: Request) {
    await this.limits.check(req, 'forgot', body.email);
    await this.resetQueue.enqueue(body.email);
    return ok(null);
  }

  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(
    @Body() body: ResetPasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.limits.check(req, 'reset', body.token);
    await this.passwordReset.reset(body.token, body.password);
    this.cookies.clear(res);
    return ok(null);
  }

  @Get('me')
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  async profile(@CurrentPrincipal() user: Principal) {
    return ok(await this.accounts.profile(user.userId));
  }

  @Patch('me')
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  async updateProfile(
    @CurrentPrincipal() user: Principal,
    @Body() body: ProfileDto,
  ) {
    return ok(await this.accounts.updateName(user.userId, body.name));
  }

  @Post('change-password')
  @HttpCode(200)
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  async changePassword(
    @CurrentPrincipal() user: Principal,
    @Body() body: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.limits.check(req, 'change', user.userId);
    await this.accounts.changePassword(user.userId, body);
    this.cookies.clear(res);
    return ok(null);
  }

  @ApiOkResponse({
    content: { 'image/webp': { schema: { type: 'string', format: 'binary' } } },
  })
  @Get('avatar')
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  async avatar(@CurrentPrincipal() user: Principal) {
    return new StreamableFile(await this.accounts.avatar(user.userId), {
      type: 'image/webp',
    });
  }

  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['avatar'],
      properties: { avatar: { type: 'string', format: 'binary' } },
    },
  })
  @Post('avatar')
  @HttpCode(200)
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: { fileSize: 1_048_576, files: 1, fields: 0, parts: 2 },
    }),
  )
  async uploadAvatar(
    @CurrentPrincipal() user: Principal,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req: Request,
  ) {
    await this.limits.check(req, 'avatar', user.userId);
    return ok(await this.accounts.updateAvatar(user.userId, file));
  }

  @Delete('avatar')
  @ApiCookieAuth('session')
  @UseGuards(AccessGuard)
  async removeAvatar(@CurrentPrincipal() user: Principal) {
    return ok(await this.accounts.removeAvatar(user.userId));
  }
}
