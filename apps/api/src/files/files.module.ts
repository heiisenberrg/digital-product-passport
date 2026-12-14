import { resolve } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalDisk, StorageModule } from '@nestjs/storage';
import type { Env } from '../config/env.schema.js';
import { FilesController } from './files.controller.js';
import { FilesService } from './files.service.js';

/**
 * Uploaded files: where their bytes are kept (a folder now; an S3 disk later
 * changes only this module), their metadata, and GET /files/:id.
 */
@Module({
  imports: [
    // Global: upload routes in other modules write to the same disk.
    StorageModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        disks: {
          uploads: new LocalDisk({
            root: resolve(config.get('UPLOADS_DIR', { infer: true })),
          }),
        },
      }),
    }),
  ],
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService],
})
export class FilesModule {}
