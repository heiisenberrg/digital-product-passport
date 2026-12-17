import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/authenticated-user.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { ApiQueryParams } from '../common/openapi/api-query-params.decorator.js';
import { UserPolicy } from './user.policy.js';
import {
  type CreateUserBody,
  createUserBodySchema,
  type UpdateUserBody,
  updateUserBodySchema,
  type UserList,
  type UserListQuery,
  userListQuerySchema,
  userListSchema,
  type UserView,
  userSchema,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

const userId = z.uuid('Not a user id.');

@ApiTags('Users')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Can(UserPolicy, 'manage')
  @ApiOperation({
    summary: 'List users',
    description:
      'Administrators only. Everyone in the organization, deactivated users ' +
      'included, or those matching q.',
  })
  @ApiQueryParams(userListQuerySchema)
  @ApiOkResponse({ standardSchema: userListSchema })
  @ApiErrorResponses(400, 401, 403)
  async list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: userListQuerySchema }) query: UserListQuery,
  ): Promise<UserList> {
    return { data: await this.users.list(user.organizationId, query.q) };
  }

  @Post()
  @Can(UserPolicy, 'manage')
  @ApiOperation({
    summary: 'Create a user',
    description:
      'Administrators only. The administrator sets the first password and ' +
      'shares it securely. The user must change it before signing in. 409 when the email address ' +
      'already has an account.',
  })
  @ApiCreatedResponse({ standardSchema: userSchema })
  @ApiErrorResponses(400, 401, 403, 409)
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createUserBodySchema }) body: CreateUserBody,
  ): Promise<UserView> {
    return this.users.create(user, body);
  }

  @Patch(':id')
  @Can(UserPolicy, 'manage')
  @ApiOperation({
    summary: 'Change a user’s role, active state or password',
    description:
      'Administrators only; send only what changes. Deactivating someone or ' +
      'setting a new password ends their sessions at once. 422 when the change ' +
      'would leave no active administrator, deactivates yourself, or sets your ' +
      'own password (use PATCH /users/me/password).',
  })
  @ApiOkResponse({ standardSchema: userSchema })
  @ApiErrorResponses(400, 401, 403, 404, 422)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: userId }) id: string,
    @Body({ schema: updateUserBodySchema }) body: UpdateUserBody,
  ): Promise<UserView> {
    return this.users.update(user, id, body);
  }
}
