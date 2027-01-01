import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { env } from '../config/env.js';
import { JOBS_QUEUE_NAME } from './queue.constants.js';
import { QueueProcessor } from './queue.processor.js';
import { QueueService } from './queue.service.js';

@Global()
@Module({
  imports: [BullModule.registerQueue({ name: JOBS_QUEUE_NAME })],
  providers:
    env.NODE_ENV === 'test' ? [QueueService] : [QueueService, QueueProcessor],
  exports: [BullModule, QueueService],
})
export class QueueModule {}
