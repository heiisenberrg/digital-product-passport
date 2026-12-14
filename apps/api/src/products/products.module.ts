import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module.js';
import { CertificationsController } from './certifications/certifications.controller.js';
import { CertificationsService } from './certifications/certifications.service.js';
import { DocumentsController } from './documents/documents.controller.js';
import { DocumentsService } from './documents/documents.service.js';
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
 * Products: general information, materials, sustainability, images,
 * certifications and documents.
 * Publishing builds on it.
 */
@Module({
  imports: [FilesModule],
  controllers: [
    ProductsController,
    MaterialsController,
    SustainabilityController,
    ImagesController,
    CertificationsController,
    DocumentsController,
  ],
  providers: [
    ProductsService,
    ProductPolicy,
    MaterialsService,
    SustainabilityService,
    ImagesService,
    CertificationsService,
    DocumentsService,
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
