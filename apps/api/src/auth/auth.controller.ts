import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationError,
  CurrentUser,
  Public,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import type { Env } from '../config/env.schema.js';
import {
  AuthCookies,
  REFRESH_TOKEN_COOKIE,
  readCookie,
} from './auth-cookies.js';
import {
  type CurrentUserProfile,
  currentUserSchema,
  type FirstPasswordBody,
  firstPasswordBodySchema,
  type RefreshResponse,
  refreshResponseSchema,
  type SignInBody,
  signInBodySchema,
  type SignInResponse,
  signInResponseSchema,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import type { AuthUser } from './authenticated-user.js';
import { SignInThrottlerGuard } from './sign-in-throttler.guard.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly cookies: AuthCookies;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    const appOrigin = new URL(config.get('APP_ORIGIN', { infer: true }));
    this.cookies = new AuthCookies(appOrigin.protocol === 'https:');
  }

  @Public()
  @UseGuards(SignInThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign in with email and password',
    description:
      'Sets the `access_token` and `refresh_token` httpOnly cookies, and returns the access token for API clients. ' +
      'Invalid credentials return 401. A valid temporary password returns 401 with code password_change_required, without tokens. Use POST /auth/first-password and sign in again. ' +
      'Limited to 5 attempts a minute per IP and email, and 20 a minute per IP ' +
      'whatever the email (429 after that).',
  })
  @ApiOkResponse({ standardSchema: signInResponseSchema })
  @ApiErrorResponses(400, 401, 429)
  async login(
    @Body({ schema: signInBodySchema }) body: SignInBody,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SignInResponse> {
    const { tokens, user } = await this.auth.signIn(body.email, body.password);
    this.cookies.set(response, tokens);
    return {
      accessToken: tokens.accessToken,
      expiresIn: tokens.expiresIn,
      user,
    };
  }

  @Public()
  @UseGuards(SignInThrottlerGuard)
  @Post('first-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Replace a temporary password before first sign-in',
    description:
      'Send the email, temporary password and a different newPassword. Only active accounts awaiting a change qualify. Success ends existing sessions and issues no tokens. Sign in again with the new password.',
  })
  @ApiNoContentResponse({
    description: 'Password changed. Sign in with the new password.',
  })
  @ApiErrorResponses(400, 401, 422, 429)
  async firstPassword(
    @Body({ schema: firstPasswordBodySchema }) body: FirstPasswordBody,
  ): Promise<void> {
    await this.auth.completeFirstPassword(
      body.email,
      body.password,
      body.newPassword,
    );
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Trade the refresh token cookie for a new token pair',
    description:
      'The refresh token is single use: this replaces both cookies. The new access token ' +
      "is only in its cookie, which page scripts can't read. A token used twice " +
      'revokes its whole sign-in (someone else holds it), unless it was replaced less than ' +
      '30 seconds ago and its successor is unused: its answer was lost, and it is exchanged ' +
      'again. On any failure the cookies are cleared.',
  })
  @ApiOkResponse({ standardSchema: refreshResponseSchema })
  @ApiErrorResponses(401)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RefreshResponse> {
    const token = readCookie(request.headers.cookie, REFRESH_TOKEN_COOKIE);
    if (!token) {
      throw new AuthenticationError('No refresh token', {
        code: 'missing_credentials',
      });
    }
    try {
      const tokens = await this.auth.refresh(token);
      this.cookies.set(response, tokens);
      return { expiresIn: tokens.expiresIn };
    } catch (error) {
      // A spent, expired or revoked token will never work again: stop the browser sending it.
      if (error instanceof AuthenticationError) this.cookies.clear(response);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Sign out this device',
    description:
      'Revokes the sign-in the refresh token cookie belongs to and clears both cookies. ' +
      'Works with an expired access token, and answers 204 even without cookies.',
  })
  @ApiNoContentResponse({
    description: 'Signed out: both cookies are cleared.',
  })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.signOut(
      readCookie(request.headers.cookie, REFRESH_TOKEN_COOKIE),
    );
    this.cookies.clear(response);
  }

  @Can.Anyone()
  @Get('me')
  @ApiBearerAuth()
  @ApiCookieAuth()
  @ApiOperation({ summary: 'The signed-in user' })
  @ApiOkResponse({ standardSchema: currentUserSchema })
  @ApiErrorResponses(401)
  me(@CurrentUser() user: AuthUser): Promise<CurrentUserProfile> {
    return this.auth.profile(user.id);
  }
}
