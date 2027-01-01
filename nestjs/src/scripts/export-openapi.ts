import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getQueueToken } from '@nestjs/bullmq';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module.js';
import { JOBS_QUEUE_NAME } from '../queue/queue.constants.js';
import { createSwaggerDocument } from '../swagger.js';

process.env.NODE_ENV = 'test';

async function exportOpenApi() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(getQueueToken(JOBS_QUEUE_NAME))
    .useValue({
      add: () => Promise.resolve({}),
      close: () => Promise.resolve(),
    })
    .compile();

  const app = moduleRef.createNestApplication(new FastifyAdapter());
  await app.init();

  const document = createSwaggerDocument(app);
  const outputPath = resolve(import.meta.dirname, '../../openapi.json');
  writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');

  await app.close();
  console.log(`OpenAPI spec written to ${outputPath}`);
  process.exit(0);
}

await exportOpenApi();
