import { index, pgTable, text } from 'drizzle-orm/pg-core';
import { createdAt } from './columns';

export const storedObjects = pgTable(
  'stored_objects',
  {
    key: text('key').primaryKey(),
    createdAt: createdAt(),
  },
  (table) => [index('stored_objects_created_idx').on(table.createdAt)],
);
