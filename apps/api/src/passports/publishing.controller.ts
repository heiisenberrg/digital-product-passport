import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/authenticated-user.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import {
  type PassportBrief,
  passportBriefSchema,
} from '../products/products.schemas.js';
import {
  type PublicPassport,
  publicPassportSchema,
  type PublishReadiness,
  publishReadinessSchema,
} from './passports.schemas.js';
import { PublishingPolicy } from './publishing.policy.js';
import { PublishingService } from './publishing.service.js';

const productId = z.uuid('Not a product id.');

@ApiTags('Publishing')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('products/:id')
export class PublishingController {
  constructor(private readonly publishing: PublishingService) {}

  @Get('readiness')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Check what publishing still needs',
    description:
      'The same checks POST /products/{id}/publish makes, on the saved data.',
  })
  @ApiOkResponse({ standardSchema: publishReadinessSchema })
  @ApiErrorResponses(400, 401, 404)
  readiness(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<PublishReadiness> {
    return this.publishing.readiness(user.organizationId, id);
  }

  @Get('preview')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Preview the passport',
    description:
      'The saved changes as the public passport would show them, before ' +
      'they are published and even when they can’t be yet. File links are ' +
      'for signed-in users.',
  })
  @ApiOkResponse({ standardSchema: publicPassportSchema })
  @ApiErrorResponses(400, 401, 404)
  preview(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<PublicPassport> {
    return this.publishing.preview(user.organizationId, id);
  }

  @Post('publish')
  @Can.Anyone()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Publish the product',
    description:
      'Freezes the saved data as the passport’s next version and makes it ' +
      'public. The first publish creates the passport ID, which its link and ' +
      'QR code keep for good. 422 naming each missing field when it isn’t ' +
      'ready (GET /products/{id}/readiness says the same beforehand). 409 ' +
      'when the live version already shows exactly this content, the ' +
      'organization’s profile included.',
  })
  @ApiOkResponse({ standardSchema: passportBriefSchema })
  @ApiErrorResponses(400, 401, 404, 409, 422)
  publish(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<PassportBrief> {
    return this.publishing.publish(user, id);
  }

  @Post('unpublish')
  @Can(PublishingPolicy, 'unpublish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Unpublish the product',
    description:
      'Administrators only. Withdraws the passport: its link and QR code then ' +
      'say it is no longer available (410). The product goes back to draft ' +
      'and keeps its passport ID; publishing again makes the passport active ' +
      'as the next version. 409 when the product isn’t published.',
  })
  @ApiOkResponse({ standardSchema: passportBriefSchema })
  @ApiErrorResponses(400, 401, 403, 404, 409)
  unpublish(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<PassportBrief> {
    return this.publishing.unpublish(user, id);
  }
}
