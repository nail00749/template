import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

describe('parseEnv', () => {
  it('applies defaults when env vars are absent', () => {
    const parsed = parseEnv({});
    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.LOG_LEVEL).toBe('log');
    expect(parsed.PORT).toBe(3001);
    expect(parsed.CORS_ORIGIN).toBe('http://localhost:3000');
    expect(parsed.DATABASE_URL).toBe(
      'postgresql://postgres:postgres@localhost:5432/app',
    );
    expect(parsed.S3_BUCKET).toBe('app-files');
    expect(parsed.OPENROUTER_DEFAULT_MODEL).toBe(
      'deepseek/deepseek-v4.1-flash-1214',
    );
    expect(parsed.REDIS_URL).toBe('redis://localhost:6379');
    expect(parsed.JOBS_QUEUE_CONCURRENCY).toBe(3);
  });

  it('rejects invalid DATABASE_URL', () => {
    expect(() => parseEnv({ DATABASE_URL: 'not-a-url' })).toThrow();
  });

  it('rejects invalid PORT', () => {
    expect(() => parseEnv({ PORT: '70000' })).toThrow();
  });
});
