import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Patch,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import type { Env } from '../config/env.schema.js';
import { AuthCookies } from './auth-cookies.js';
import {
  type AccessTokenResponse,
  accessTokenSchema,
  type ChangePasswordBody,
  changePasswordBodySchema,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { PasswordThrottlerGuard } from './password-throttler.guard.js';
import type { AuthUser } from './authenticated-user.js';

/** What signed-in users change about their own account. */
@ApiTags('Users')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('users/me')
export class AccountController {
  private readonly cookies: AuthCookies;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    const appOrigin = new URL(config.get('APP_ORIGIN', { infer: true }));
    this.cookies = new AuthCookies(appOrigin.protocol === 'https:');
  }

  @Patch('password')
  @Can.Anyone()
  @UseGuards(PasswordThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Change your password',
    description:
      'Any signed-in user. 422 when the current password is wrong; 429 after ' +
      '5 tries in a minute. Every sign-in of yours ends at once, other ' +
      'devices included; this one gets new cookies and a new access token, ' +
      'as at sign-in.',
  })
  @ApiOkResponse({ standardSchema: accessTokenSchema })
  @ApiErrorResponses(400, 401, 422, 429)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body({ schema: changePasswordBodySchema }) body: ChangePasswordBody,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AccessTokenResponse> {
    const tokens = await this.auth.changePassword(
      user,
      body.currentPassword,
      body.newPassword,
    );
    this.cookies.set(response, tokens);
    return { accessToken: tokens.accessToken, expiresIn: tokens.expiresIn };
  }
}
