import { Module } from '@nestjs/common';
import { UserPolicy } from './user.policy.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

/**
 * The organization's users, managed by administrators. Changing your own
 * password is in AuthModule (PATCH /users/me/password), beside sign-in.
 */
@Module({
  controllers: [UsersController],
  providers: [UsersService, UserPolicy],
})
export class UsersModule {}
