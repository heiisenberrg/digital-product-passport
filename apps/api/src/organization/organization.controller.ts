import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UploadedFile,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { StoredUpload } from '@nestjs/storage';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/authenticated-user.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { IMAGE_UPLOAD, parseUpload, Upload } from '../files/uploads.js';
import {
  organizationSchema,
  type OrganizationView,
  type UpdateOrganizationBody,
  updateOrganizationBodySchema,
  UPLOAD_LOGO_BODY_DOC,
} from './organization.schemas.js';
import { OrganizationPolicy } from './organization.policy.js';
import { OrganizationService } from './organization.service.js';

/** A logo upload sends the file and nothing else. */
const noFields = z.object({});

@ApiTags('Organization')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('organization')
export class OrganizationController {
  constructor(private readonly organization: OrganizationService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Get the organization',
    description:
      'The signed-in user’s organization: the profile public passports ' +
      'show, its time zone and where public passports live.',
  })
  @ApiOkResponse({ standardSchema: organizationSchema })
  @ApiErrorResponses(401)
  get(@CurrentUser() user: AuthUser): Promise<OrganizationView> {
    return this.organization.get(user.organizationId);
  }

  @Patch()
  @Can(OrganizationPolicy, 'manage')
  @ApiOperation({
    summary: 'Update the organization',
    description:
      'Administrators only. Send only what changes. Published passports ' +
      'show the new profile once they are published again.',
  })
  @ApiOkResponse({ standardSchema: organizationSchema })
  @ApiErrorResponses(400, 401, 403)
  update(
    @CurrentUser() user: AuthUser,
    @Body({ schema: updateOrganizationBodySchema })
    body: UpdateOrganizationBody,
  ): Promise<OrganizationView> {
    return this.organization.update(user.organizationId, body);
  }

  @Post('logo')
  @HttpCode(HttpStatus.OK)
  @Can(OrganizationPolicy, 'manage')
  @Upload(IMAGE_UPLOAD)
  @ApiOperation({
    summary: 'Set the logo',
    description:
      'Administrators only. multipart/form-data. A JPEG, PNG or WebP image ' +
      '(read from its bytes; 415 otherwise) up to 5 MB (413). Replaces any ' +
      'logo there was; the old file stays for passports that show it.',
  })
  @ApiBody({ schema: UPLOAD_LOGO_BODY_DOC })
  @ApiOkResponse({ standardSchema: organizationSchema })
  @ApiErrorResponses(400, 401, 403, 413, 415)
  setLogo(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: StoredUpload | undefined,
    @Body() body: unknown,
  ): Promise<OrganizationView> {
    const { upload } = parseUpload(file, body, noFields);
    return this.organization.setLogo(user, upload);
  }

  @Delete('logo')
  @Can(OrganizationPolicy, 'manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove the logo',
    description:
      'Administrators only. Removing a logo when there is none changes nothing.',
  })
  @ApiNoContentResponse({ description: 'Removed.' })
  @ApiErrorResponses(401, 403)
  async removeLogo(@CurrentUser() user: AuthUser): Promise<void> {
    await this.organization.removeLogo(user.organizationId);
  }
}
