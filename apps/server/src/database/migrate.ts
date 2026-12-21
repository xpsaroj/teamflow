import 'reflect-metadata';
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { databaseUrl } from '../config/database';
import { migrateUploads } from '../storage/migrate-uploads';
import { DatabaseService } from './database.service';

async function runMigrations(): Promise<void> {
  const client = new Client({
    connectionString: databaseUrl(),
    application_name: 'teamflow-migrate',
    connectionTimeoutMillis: 5_000,
  });

  try {
    await client.connect();
    await client.query("set lock_timeout = '30s'");
    // The session lock serializes deploys. Closing the client releases it.
    await client.query('select pg_advisory_lock($1, $2)', [1413893207, 1]);
    await migrate(drizzle(client), {
      migrationsFolder: resolve(process.cwd(), 'drizzle'),
    });
    console.info('Database migrations applied');
    const database = new DatabaseService();
    try {
      await migrateUploads(database, false);
      if (process.argv.includes('--prune-legacy-files'))
        await migrateUploads(database, true);
    } finally {
      await database.onApplicationShutdown();
    }
  } finally {
    await client.end();
  }
}

void runMigrations().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
