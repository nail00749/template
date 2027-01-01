import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import {
  buildDeterministicJobId,
  isPgUniqueViolation,
  normalizeIdempotencyKey,
} from '../common/idempotency.js';
import { DRIZZLE, type Database } from '../db/database.module.js';
import { backgroundJobs } from '../db/schema.js';
import {
  DEFAULT_JOB_OPTIONS,
  JOBS_QUEUE_NAME,
  type BackgroundJobData,
} from './queue.constants.js';

export interface EnqueueJobOptions {
  type: string;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface EnqueueJobResult {
  id: string;
  type: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  deduplicated: boolean;
}

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @InjectQueue(JOBS_QUEUE_NAME)
    private readonly jobsQueue: Queue<BackgroundJobData>,
  ) {}

  async enqueue(options: EnqueueJobOptions): Promise<EnqueueJobResult> {
    const idempotencyKey = normalizeIdempotencyKey(options.idempotencyKey);

    if (idempotencyKey) {
      const existing = await this.db.query.backgroundJobs.findFirst({
        where: eq(backgroundJobs.idempotencyKey, idempotencyKey),
      });
      if (existing) {
        return {
          id: existing.id,
          type: existing.type,
          status: existing.status,
          deduplicated: true,
        };
      }
    }

    let created: typeof backgroundJobs.$inferSelect;
    try {
      const [inserted] = await this.db
        .insert(backgroundJobs)
        .values({
          type: options.type,
          status: 'pending',
          idempotencyKey,
          payload: options.payload,
        })
        .returning();
      created = inserted;
    } catch (error) {
      if (idempotencyKey && isPgUniqueViolation(error)) {
        const existing = await this.db.query.backgroundJobs.findFirst({
          where: eq(backgroundJobs.idempotencyKey, idempotencyKey),
        });
        if (existing) {
          return {
            id: existing.id,
            type: existing.type,
            status: existing.status,
            deduplicated: true,
          };
        }
      }
      throw error;
    }

    const jobId = buildDeterministicJobId(
      options.type,
      idempotencyKey ?? created.id,
    );

    await this.jobsQueue.add(
      options.type,
      {
        jobRecordId: created.id,
        type: options.type,
        payload: options.payload,
      },
      {
        ...DEFAULT_JOB_OPTIONS,
        jobId,
      },
    );

    this.logger.log({
      event: 'queue.job.enqueued',
      jobRecordId: created.id,
      jobId,
      type: options.type,
    });

    return {
      id: created.id,
      type: created.type,
      status: created.status,
      deduplicated: false,
    };
  }

  async markRunning(jobRecordId: string, attempt: number): Promise<void> {
    await this.db
      .update(backgroundJobs)
      .set({
        status: 'running',
        attempts: attempt,
        errorMessage: null,
      })
      .where(eq(backgroundJobs.id, jobRecordId));
  }

  async markCompleted(
    jobRecordId: string,
    result: Record<string, unknown> | null = null,
  ): Promise<void> {
    await this.db
      .update(backgroundJobs)
      .set({
        status: 'completed',
        result,
        completedAt: new Date(),
      })
      .where(eq(backgroundJobs.id, jobRecordId));
  }

  async markFailed(jobRecordId: string, errorMessage: string): Promise<void> {
    await this.db
      .update(backgroundJobs)
      .set({
        status: 'failed',
        errorMessage,
        completedAt: new Date(),
      })
      .where(eq(backgroundJobs.id, jobRecordId));
  }
}
