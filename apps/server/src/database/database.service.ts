import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { databaseUrl } from '../config/database';
import * as schema from './schema';

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseService.name);

  private readonly pool = new Pool({
    connectionString: databaseUrl(),
    application_name: 'teamflow-api',
    max: 10,
    connectionTimeoutMillis: 1_500,
    statement_timeout: 15_000,
  });

  readonly db = drizzle(this.pool, { schema });

  constructor() {
    this.pool.on('error', () => {
      this.logger.warn('An idle PostgreSQL connection closed unexpectedly');
    });
  }

  async checkReadiness(): Promise<void> {
    await this.db.execute(sql`select id from ${schema.users} limit 0`);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
