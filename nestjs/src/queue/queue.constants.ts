import type { JobsOptions } from 'bullmq';

export const JOBS_QUEUE_NAME = 'background-jobs';

export interface BackgroundJobData {
  jobRecordId: string;
  type: string;
  payload: Record<string, unknown>;
}

export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 3000,
  },
  removeOnComplete: 1000,
  removeOnFail: 5000,
};
