import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { databaseUrl } from '../src/config/database';
import * as schema from '../src/database/schema';
import { seedDevelopment } from './fixtures';

async function seed(): Promise<void> {
  const mode = process.env.NODE_ENV;
  if (mode !== 'development' && mode !== 'test') {
    throw new Error(
      'Development seeding requires NODE_ENV=development or test',
    );
  }

  const pool = new Pool({
    connectionString: databaseUrl(),
    connectionTimeoutMillis: 5_000,
  });
  try {
    await seedDevelopment(drizzle(pool, { schema }));
    console.info('Development data is ready');
  } finally {
    await pool.end();
  }
}

void seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
