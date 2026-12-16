import { customType, timestamp, uuid } from 'drizzle-orm/pg-core';

export const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

export const id = () => uuid('id').defaultRandom().primaryKey();

export const timestampWithZone = (name: string) =>
  timestamp(name, { withTimezone: true });

export const createdAt = () =>
  timestampWithZone('created_at').defaultNow().notNull();

export const updatedAt = () =>
  timestampWithZone('updated_at')
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());
