import 'reflect-metadata';
import { resolve } from 'node:path';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { NodePgSession } from 'drizzle-orm/node-postgres';
import { PgDialect } from 'drizzle-orm/pg-core';
import { Client } from 'pg';
import { databaseUrl } from '../config/database';
import { verifyUploads } from './verify-uploads';
import { ObjectStorage } from '../storage/object-storage';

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
    const storage = new ObjectStorage();
    await storage.check();
    const config = { migrationsFolder: resolve(process.cwd(), 'drizzle') };
    const migrations = readMigrationFiles(config);
    const dialect = new PgDialect();
    const session = new NodePgSession<
      Record<string, never>,
      Record<string, never>
    >(client, dialect, undefined);
    // Older installs need the object references in 0010 before 0011 can run.
    const cleanup = 11;
    await dialect.migrate(migrations.slice(0, cleanup), session, config);
    const { rows } = await client.query<{ legacy: boolean }>(
      "select to_regclass('public.task_attachment_contents') is not null as legacy",
    );
    if (rows[0]?.legacy) {
      await verifyUploads(client, storage);
    }
    await dialect.migrate(migrations.slice(cleanup), session, config);
    console.info('Database migrations applied');
  } finally {
    await client.end();
  }
}

void runMigrations().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
