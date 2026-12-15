import { eq } from 'drizzle-orm';
import type { DatabaseService } from '../../database/database.service';
import { users } from '../../database/schema';

export type AuthTransaction = Parameters<
  Parameters<DatabaseService['db']['transaction']>[0]
>[0];

export const publicUser = {
  id: users.id,
  email: users.email,
  name: users.name,
  avatarUrl: users.avatarUrl,
};

export async function lockAccount(tx: AuthTransaction, userId: string) {
  const [account] = await tx
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .for('update');
  return account;
}
