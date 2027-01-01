import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { env } from '../config/env.js';
import { JOBS_QUEUE_NAME, type BackgroundJobData } from './queue.constants.js';
import { QueueService } from './queue.service.js';

@Processor(JOBS_QUEUE_NAME, {
  concurrency: env.JOBS_QUEUE_CONCURRENCY,
})
export class QueueProcessor extends WorkerHost {
  private readonly logger = new Logger(QueueProcessor.name);

  constructor(private readonly queueService: QueueService) {
    super();
  }

  async process(job: Job<BackgroundJobData>): Promise<void> {
    const attempt = job.attemptsMade + 1;
    const { jobRecordId, type } = job.data;

    this.logger.log({
      event: 'queue.job.started',
      jobRecordId,
      jobId: job.id,
      type,
      attempt,
    });

    await this.queueService.markRunning(jobRecordId, attempt);

    try {
      // Register domain job handlers here or split into dedicated feature queues.
      await this.queueService.markCompleted(jobRecordId, {
        processedAt: new Date().toISOString(),
      });

      this.logger.log({
        event: 'queue.job.completed',
        jobRecordId,
        jobId: job.id,
        type,
        attempt,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      await this.queueService.markFailed(jobRecordId, errorMessage);
      this.logger.error({
        event: 'queue.job.failed',
        jobRecordId,
        jobId: job.id,
        type,
        attempt,
        error: errorMessage,
      });
      throw error;
    }
  }
}
