import { Module } from '@nestjs/common';
import { ProductPolicy } from './product.policy.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

/** Products' general information. Materials, files and publishing build on it. */
@Module({
  controllers: [ProductsController],
  providers: [ProductsService, ProductPolicy],
  exports: [ProductsService],
})
export class ProductsModule {}
