import { Global, Module } from '@nestjs/common';
import { env } from '../config/env.js';
import {
  S3_CONFIG,
  StorageService,
  type StorageConfig,
} from './storage.service.js';

@Global()
@Module({
  providers: [
    {
      provide: S3_CONFIG,
      useFactory: (): StorageConfig => ({
        endpoint: env.S3_ENDPOINT,
        region: env.S3_REGION,
        bucket: env.S3_BUCKET,
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      }),
    },
    StorageService,
  ],
  exports: [S3_CONFIG, StorageService],
})
export class StorageModule {}
