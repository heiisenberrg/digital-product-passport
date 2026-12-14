import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module.js';
import { ImagesController } from './images/images.controller.js';
import { ImagesService } from './images/images.service.js';
import { MaterialsController } from './materials/materials.controller.js';
import { MaterialsService } from './materials/materials.service.js';
import { ProductPolicy } from './product.policy.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { SustainabilityController } from './sustainability/sustainability.controller.js';
import { SustainabilityService } from './sustainability/sustainability.service.js';

/**
 * Products: general information, materials, sustainability and images.
 * Publishing builds on it.
 */
@Module({
  imports: [FilesModule],
  controllers: [
    ProductsController,
    MaterialsController,
    SustainabilityController,
    ImagesController,
  ],
  providers: [
    ProductsService,
    ProductPolicy,
    MaterialsService,
    SustainabilityService,
    ImagesService,
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
