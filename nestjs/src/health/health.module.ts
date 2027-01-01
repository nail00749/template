import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { JOBS_QUEUE_NAME } from '../queue/queue.constants.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [BullModule.registerQueue({ name: JOBS_QUEUE_NAME })],
  controllers: [HealthController],
})
export class HealthModule {}
