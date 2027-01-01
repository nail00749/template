import { InjectQueue } from '@nestjs/bullmq';
import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Queue } from 'bullmq';
import type { Pool } from 'pg';
import { z } from 'zod';
import { DATABASE_POOL } from '../db/database.module.js';
import { JOBS_QUEUE_NAME } from '../queue/queue.constants.js';

export const livenessResponseDtoSchema = z.object({
  status: z.literal('ok'),
  timestamp: z.iso.datetime(),
});

export const readinessResponseDtoSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  checks: z.object({
    postgres: z.enum(['up', 'down']),
    redis: z.enum(['up', 'down']),
  }),
  timestamp: z.iso.datetime(),
});

export type LivenessResponseDto = z.infer<typeof livenessResponseDtoSchema>;
export type ReadinessResponseDto = z.infer<typeof readinessResponseDtoSchema>;

@ApiTags('Health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(
    @Inject(DATABASE_POOL) private readonly pool: Pool,
    @InjectQueue(JOBS_QUEUE_NAME) private readonly jobsQueue: Queue,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Liveness probe' })
  @ApiOkResponse({ standardSchema: livenessResponseDtoSchema })
  liveness(): LivenessResponseDto {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe (PostgreSQL & Redis)' })
  @ApiOkResponse({ standardSchema: readinessResponseDtoSchema })
  async readiness(): Promise<ReadinessResponseDto> {
    const [postgres, redis] = await Promise.all([
      this.checkPostgres(),
      this.checkRedis(),
    ]);

    return {
      status: postgres === 'up' && redis === 'up' ? 'ok' : 'degraded',
      checks: { postgres, redis },
      timestamp: new Date().toISOString(),
    };
  }

  private async checkPostgres(): Promise<'up' | 'down'> {
    try {
      await this.pool.query('SELECT 1');
      return 'up';
    } catch {
      return 'down';
    }
  }

  private async checkRedis(): Promise<'up' | 'down'> {
    try {
      await this.jobsQueue.getJobCounts('waiting');
      return 'up';
    } catch {
      return 'down';
    }
  }
}
