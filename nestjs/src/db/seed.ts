import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '../config/env.js';
import * as schema from './schema.js';

async function seed() {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  try {
    await db
      .insert(schema.items)
      .values([
        {
          name: 'Sample Active Item',
          slug: 'sample-active-item',
          description:
            'Example record demonstrating CRUD, FTS, and pagination.',
          status: 'active',
        },
        {
          name: 'Sample Draft Item',
          slug: 'sample-draft-item',
          description: 'Second example record in draft status.',
          status: 'draft',
        },
      ])
      .onConflictDoNothing({ target: schema.items.slug });

    console.log('Seed completed.');
  } finally {
    await pool.end();
  }
}

await seed();
