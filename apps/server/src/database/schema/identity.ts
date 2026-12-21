import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { storedObjects } from './storage';
import { bytea, createdAt, id, timestampWithZone, updatedAt } from './columns';

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    avatarUrl: text('avatar_url'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      'users_email_normalized',
      sql`${table.email} = lower(btrim(${table.email}))`,
    ),
    check('users_name_present', sql`length(btrim(${table.name})) > 0`),
  ],
);

export const userAvatars = pgTable(
  'user_avatars',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    image: bytea('image'),
    objectKey: text('object_key')
      .unique()
      .references(() => storedObjects.key),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      'user_avatar_has_content',
      sql`${table.image} is not null or ${table.objectKey} is not null`,
    ),
    check(
      'user_avatar_size',
      sql`octet_length(${table.image}) between 1 and 262144`,
    ),
  ],
);

export const refreshSessions = pgTable(
  'refresh_sessions',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    userAgent: text('user_agent'),
    expiresAt: timestampWithZone('expires_at').notNull(),
    rotatedAt: timestampWithZone('rotated_at'),
    revokedAt: timestampWithZone('revoked_at'),
    createdAt: createdAt(),
  },
  (table) => [
    index('refresh_sessions_user_idx').on(table.userId),
    index('refresh_sessions_family_idx').on(table.familyId),
    index('refresh_sessions_expiry_idx').on(table.expiresAt),
    uniqueIndex('refresh_sessions_single_active_token')
      .on(table.familyId)
      .where(sql`${table.rotatedAt} is null and ${table.revokedAt} is null`),
    check(
      'refresh_sessions_future_expiry',
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
  ],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestampWithZone('expires_at').notNull(),
    consumedAt: timestampWithZone('consumed_at'),
    emailSentAt: timestampWithZone('email_sent_at'),
    createdAt: createdAt(),
  },
  (table) => [
    index('password_reset_tokens_user_idx').on(table.userId),
    index('password_reset_tokens_expiry_idx').on(table.expiresAt),
    check(
      'password_reset_tokens_future_expiry',
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
  ],
);
