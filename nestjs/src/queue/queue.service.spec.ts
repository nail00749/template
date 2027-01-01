import { describe, expect, it, vi } from 'vitest';
import type { Queue } from 'bullmq';
import type { Database } from '../db/database.module.js';
import type { BackgroundJobData } from './queue.constants.js';
import { QueueService } from './queue.service.js';

describe('QueueService', () => {
  it('returns existing job when Idempotency-Key already exists without re-enqueuing', async () => {
    const existingRow = {
      id: '11111111-1111-4111-8111-111111111111',
      type: 'example.sync',
      status: 'pending' as const,
      idempotencyKey: 'req-123',
      payload: { itemId: '1' },
      result: null,
      attempts: 0,
      errorMessage: null,
      createdAt: new Date(),
      completedAt: null,
    };

    const db = {
      query: {
        backgroundJobs: {
          findFirst: vi.fn().mockResolvedValue(existingRow),
        },
      },
      insert: vi.fn(),
    } as unknown as Database;

    const add = vi.fn();
    const queue = {
      add,
    } as unknown as Queue<BackgroundJobData>;

    const service = new QueueService(db, queue);
    const result = await service.enqueue({
      type: 'example.sync',
      payload: { itemId: '1' },
      idempotencyKey: '  req-123  ',
    });

    expect(result).toEqual({
      id: existingRow.id,
      type: 'example.sync',
      status: 'pending',
      deduplicated: true,
    });
    expect(add).not.toHaveBeenCalled();
  });

  it('inserts a new job and enqueues it with a deterministic jobId', async () => {
    const createdRow = {
      id: '22222222-2222-4222-8222-222222222222',
      type: 'example.sync',
      status: 'pending' as const,
      idempotencyKey: 'req-456',
      payload: { itemId: '2' },
      result: null,
      attempts: 0,
      errorMessage: null,
      createdAt: new Date(),
      completedAt: null,
    };

    const returning = vi.fn().mockResolvedValue([createdRow]);
    const values = vi.fn().mockReturnValue({ returning });
    const db = {
      query: {
        backgroundJobs: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      },
      insert: vi.fn().mockReturnValue({ values }),
    } as unknown as Database;

    const add = vi.fn().mockResolvedValue({ id: 'job-1' });
    const queue = { add } as unknown as Queue<BackgroundJobData>;

    const service = new QueueService(db, queue);
    const result = await service.enqueue({
      type: 'example.sync',
      payload: { itemId: '2' },
      idempotencyKey: 'req-456',
    });

    expect(result).toEqual({
      id: createdRow.id,
      type: 'example.sync',
      status: 'pending',
      deduplicated: false,
    });
    expect(add).toHaveBeenCalledTimes(1);
    const [, jobData, jobOpts] = add.mock.calls[0] as [
      string,
      BackgroundJobData,
      { jobId?: string },
    ];
    expect(jobData.jobRecordId).toBe(createdRow.id);
    expect(jobOpts.jobId).toMatch(/^example\.sync-[a-f0-9]{24}$/);
  });
});
