import { Module } from '@nestjs/common';
import { MaterialsController } from './materials/materials.controller.js';
import { MaterialsService } from './materials/materials.service.js';
import { ProductPolicy } from './product.policy.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { SustainabilityController } from './sustainability/sustainability.controller.js';
import { SustainabilityService } from './sustainability/sustainability.service.js';

/**
 * Products: general information, materials and sustainability. Files and
 * publishing build on it.
 */
@Module({
  controllers: [
    ProductsController,
    MaterialsController,
    SustainabilityController,
  ],
  providers: [
    ProductsService,
    ProductPolicy,
    MaterialsService,
    SustainabilityService,
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
