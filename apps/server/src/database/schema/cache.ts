import { pgTable, text, uuid } from 'drizzle-orm/pg-core';

export const cacheRevisions = pgTable('cache_revisions', {
  scope: text('scope').primaryKey(),
  revision: uuid('revision').defaultRandom().notNull(),
  transactionId: text('transaction_id'),
});
