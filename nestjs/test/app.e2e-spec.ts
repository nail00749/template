import { getQueueToken } from '@nestjs/bullmq';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Test, type TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from './../src/app.module.js';
import { JOBS_QUEUE_NAME } from './../src/queue/queue.constants.js';
import { createSwaggerDocument } from './../src/swagger.js';

describe('AppController & OpenAPI (e2e)', () => {
  let app: NestFastifyApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(getQueueToken(JOBS_QUEUE_NAME))
      .useValue({ add: vi.fn(), close: vi.fn() })
      .compile();

    app = moduleFixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/ (GET)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/',
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe('Hello World!');
  });

  it('/health (GET) returns liveness ok', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().status).toBe('ok');
  });

  it('rejects invalid payload via native StandardSchemaValidationPipe', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/items',
      payload: { name: '', slug: 'BAD SLUG!' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().statusCode).toBe(400);
  });

  it('generates OpenAPI spec with Zod Standard Schema routes and pagination', () => {
    const spec = createSwaggerDocument(app);

    expect(spec.info.title).toBe('Backend API');
    expect(spec.paths['/health']).toBeDefined();
    expect(spec.paths['/health/ready']).toBeDefined();
    expect(spec.paths['/items']).toBeDefined();
    expect(spec.paths['/items/{id}']).toBeDefined();
    expect(spec.paths['/items/{id}/attachment']).toBeDefined();

    const postItem = spec.paths['/items']?.post;
    expect(postItem?.requestBody).toBeDefined();
    expect(postItem?.responses?.['201']).toBeDefined();
  });
});
