import { Controller, Get, Param, Query } from '@nestjs/common';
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
import { ApiQueryParams } from '../common/openapi/api-query-params.decorator.js';
import { AuditLogPolicy } from './audit-log.policy.js';
import {
  type AuditLogPage,
  type AuditLogQuery,
  auditLogQuerySchema,
  auditLogSchema,
  type ProductHistory,
  type ProductHistoryQuery,
  productHistoryQuerySchema,
  productHistorySchema,
} from './audit.schemas.js';
import { AuditService } from './audit.service.js';

const productId = z.uuid('Not a product id.');

@ApiTags('Audit log')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller()
export class AuditLogsController {
  constructor(private readonly audit: AuditService) {}

  @Get('audit-logs')
  @Can(AuditLogPolicy, 'read')
  @ApiOperation({
    summary: 'Read the audit log',
    description:
      'Administrators only. Every change made in the back office, and every ' +
      'sign-in, newest first: who, when, what, the fields it changed, the ' +
      'request id and the address it came from. Days are the organization’s.',
  })
  @ApiQueryParams(auditLogQuerySchema)
  @ApiOkResponse({ standardSchema: auditLogSchema })
  @ApiErrorResponses(400, 401, 403)
  log(
    @CurrentUser() user: AuthUser,
    @Query({ schema: auditLogQuerySchema }) query: AuditLogQuery,
  ): Promise<AuditLogPage> {
    return this.audit.log(user.organizationId, query);
  }

  @Get('products/:id/history')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Read a product’s history',
    description:
      'Every change to the product, its sections and its passport, newest ' +
      'first, with the fields each changed. Without addresses: those are in ' +
      'the audit log, for administrators.',
  })
  @ApiQueryParams(productHistoryQuerySchema)
  @ApiOkResponse({ standardSchema: productHistorySchema })
  @ApiErrorResponses(400, 401, 404)
  productHistory(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Query({ schema: productHistoryQuerySchema }) query: ProductHistoryQuery,
  ): Promise<ProductHistory> {
    return this.audit.productHistory(user.organizationId, id, query);
  }
}
