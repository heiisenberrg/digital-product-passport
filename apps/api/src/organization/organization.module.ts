import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module.js';
import { OrganizationController } from './organization.controller.js';
import { OrganizationPolicy } from './organization.policy.js';
import { OrganizationService } from './organization.service.js';

/** The organization's profile (name, logo, website, brand colour) and time zone. */
@Module({
  imports: [FilesModule],
  controllers: [OrganizationController],
  providers: [OrganizationService, OrganizationPolicy],
})
export class OrganizationModule {}
