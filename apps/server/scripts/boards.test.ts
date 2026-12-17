import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { asc, eq, sql, TransactionRollbackError } from 'drizzle-orm';
import { DatabaseService } from '../src/database/database.service';
import { boardColumns, boards, projects, teams } from '../src/database/schema';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Board tests require the isolated test environment');

const database = new DatabaseService();
after(async () => {
  await database.onApplicationShutdown();
});

void test('backfill provisions legacy boards and preserves existing column labels and order', async () => {
  const teamId = randomUUID();
  const missing = randomUUID();
  const partial = randomUUID();
  const migration = await readFile(
    'drizzle/0005_backfill_project_boards.sql',
    'utf8',
  );
  await assert.rejects(
    database.db.transaction(async (tx) => {
      await tx
        .insert(teams)
        .values({ id: teamId, name: 'Legacy board migration test' });
      await tx.insert(projects).values([
        { id: missing, teamId, name: 'No board yet' },
        { id: partial, teamId, name: 'Partial board' },
      ]);
      const [board] = await tx
        .insert(boards)
        .values({ projectId: partial })
        .returning();
      assert.ok(board);
      const [custom] = await tx
        .insert(boardColumns)
        .values({
          boardId: board.id,
          position: 3,
          status: 'DONE',
          name: 'Shipped',
        })
        .returning();
      assert.ok(custom);
      for (let pass = 0; pass < 2; pass++) {
        for (const statement of migration.split('--> statement-breakpoint'))
          await tx.execute(sql.raw(statement));
      }
      const [newBoard] = await tx
        .select()
        .from(boards)
        .where(eq(boards.projectId, missing));
      assert.ok(newBoard);
      const ordered = await tx
        .select()
        .from(boardColumns)
        .where(eq(boardColumns.boardId, newBoard.id))
        .orderBy(asc(boardColumns.position));
      assert.deepEqual(
        ordered.map(({ status, position }) => [status, position]),
        [
          ['BACKLOG', 0],
          ['TODO', 1],
          ['IN_PROGRESS', 2],
          ['IN_REVIEW', 3],
          ['DONE', 4],
        ],
      );
      const completed = await tx
        .select()
        .from(boardColumns)
        .where(eq(boardColumns.boardId, board.id))
        .orderBy(asc(boardColumns.position));
      assert.deepEqual(
        completed.map(({ position }) => position),
        [3, 4, 5, 6, 7],
      );
      const [first] = completed;
      assert.ok(first);
      assert.equal(first.id, custom.id);
      assert.equal(first.name, 'Shipped');
      tx.rollback();
    }),
    TransactionRollbackError,
  );
});
