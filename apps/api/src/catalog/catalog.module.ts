import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';
import { CategoryPolicy } from './category.policy.js';
import { CountriesController } from './countries.controller.js';

/** Reference data products point at: countries (read-only) and the organization's categories. */
@Module({
  controllers: [CountriesController, CategoriesController],
  providers: [CategoriesService, CategoryPolicy],
  exports: [CategoriesService],
})
export class CatalogModule {}
