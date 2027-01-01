import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { env } from './config/env.js';
import { setupSwagger } from './swagger.js';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function resolveNestLogLevels(level: typeof env.LOG_LEVEL): LogLevel[] {
  switch (level) {
    case 'debug':
      return ['debug', 'log', 'warn', 'error', 'fatal'];
    case 'log':
      return ['log', 'warn', 'error', 'fatal'];
    case 'warn':
      return ['warn', 'error', 'fatal'];
    case 'error':
      return ['error', 'fatal'];
  }
}

async function bootstrap() {
  const isProd = env.NODE_ENV === 'production';

  const adapter = new FastifyAdapter({
    logger: {
      level: env.LOG_LEVEL === 'log' ? 'info' : env.LOG_LEVEL,
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    },
    genReqId: (req: IncomingMessage) => {
      const header = req.headers['x-request-id'];
      if (typeof header === 'string' && header.trim().length > 0) {
        return header.trim();
      }
      return randomUUID();
    },
  });

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    adapter,
    {
      logger: new ConsoleLogger({
        json: isProd,
        logLevels: resolveNestLogLevels(env.LOG_LEVEL),
      }),
    },
  );

  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onSend', (req, reply, _payload, done) => {
      reply.header('x-request-id', req.id);
      done();
    });

  await app.register(helmet, {
    contentSecurityPolicy: isProd ? undefined : false,
  });

  await app.register(multipart, {
    limits: {
      fileSize: MAX_UPLOAD_BYTES,
      files: 1,
    },
  });

  const corsOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins.length === 1 ? corsOrigins[0] : corsOrigins,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-Request-Id',
    ],
    credentials: true,
  });

  app.enableShutdownHooks();
  setupSwagger(app);

  await app.listen(env.PORT, '0.0.0.0');
}

await bootstrap();
