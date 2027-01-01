import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  LOG_LEVEL: z.enum(['debug', 'log', 'warn', 'error']).default('log'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  DATABASE_URL: z
    .url()
    .default('postgresql://postgres:postgres@localhost:5432/app'),
  S3_ENDPOINT: z.url().optional(),
  S3_REGION: z.string().min(1).default('us-east-1'),
  S3_BUCKET: z.string().min(1).default('app-files'),
  S3_ACCESS_KEY_ID: z.string().default(''),
  S3_SECRET_ACCESS_KEY: z.string().default(''),
  OPENROUTER_API_KEY: z.string().default(''),
  OPENROUTER_DEFAULT_MODEL: z
    .string()
    .min(1)
    .default('deepseek/deepseek-v4.1-flash-1214'),
  REDIS_URL: z.url().default('redis://localhost:6379'),
  JOBS_QUEUE_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(3),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(
  source: Record<string, string | undefined> = process.env,
): Env {
  return envSchema.parse(source);
}

export const env: Env = parseEnv();
