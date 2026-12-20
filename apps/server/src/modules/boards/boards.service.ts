import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { boardColumns, boards, tasks } from '../../database/schema';
import {
  canManageProject,
  requireProjectAccess,
} from '../projects/project-access';
import type { ProjectTaskParams, Status, TaskParams } from '../tasks/tasks.dto';
import { taskFilter, TasksService } from '../tasks/tasks.service';
import {
  lockTeamForMember,
  type TeamRole,
  type Transaction,
} from '../teams/team-access';
import type {
  BoardColumnParams,
  BoardQueryDto,
  MoveTaskDto,
  RenameColumnDto,
  ReorderColumnsDto,
} from './boards.dto';

type Context = ProjectTaskParams & { actor: string };
type Column = typeof boardColumns.$inferSelect;
type Position = { id: string; position: number };

const pageKey = {
  BACKLOG: 'backlog',
  TODO: 'todo',
  IN_PROGRESS: 'inProgress',
  IN_REVIEW: 'inReview',
  DONE: 'done',
} as const;

@Injectable()
export class BoardsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly taskService: TasksService,
  ) {}

  get(context: Context, query: BoardQueryDto) {
    return this.database.db.transaction(
      async (tx) => {
        const { project, role } = await requireProjectAccess(
          tx,
          context.teamId,
          context.projectId,
          context.actor,
        );
        const editable = project.status !== 'ARCHIVED';
        return this.snapshot(
          tx,
          project.id,
          query,
          editable,
          editable && canManageProject(project, role, context.actor),
        );
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  move(
    context: TaskParams & { actor: string },
    input: MoveTaskDto,
    query: BoardQueryDto,
  ) {
    if (Boolean(input.anchorId) !== Boolean(input.placement))
      throw new BadRequestException('Provide both an anchor and its placement');
    if (input.anchorId?.toLowerCase() === context.taskId.toLowerCase())
      throw new BadRequestException('Choose a different card as the anchor');

    return this.taskService.writeTask(
      context,
      async (tx, task, role, ownerId) => {
        if (task.status !== input.sourceStatus)
          throw new ConflictException(
            'This task changed columns. Refresh the board and try again.',
          );
        const { id: boardId, columns } = await this.findBoard(
          tx,
          task.projectId,
        );
        if (!columns.some(({ status }) => status === input.targetStatus))
          throw new BadRequestException('Choose a column on this board');

        const crossColumn = task.status !== input.targetStatus;
        const affected = crossColumn
          ? [task.status, input.targetStatus]
          : [task.status];
        const rows = await tx
          .select({
            id: tasks.id,
            status: tasks.status,
            position: tasks.position,
          })
          .from(tasks)
          .where(
            and(
              eq(tasks.projectId, task.projectId),
              inArray(tasks.status, affected),
            ),
          )
          .orderBy(asc(tasks.position), asc(tasks.id));
        const original = rows.filter(
          ({ status }) => status === input.targetStatus,
        );
        const destination = original.filter(({ id }) => id !== task.id);
        const anchorIndex = input.anchorId
          ? destination.findIndex(
              ({ id }) => id === input.anchorId?.toLowerCase(),
            )
          : -1;
        if (input.anchorId && anchorIndex === -1)
          throw new ConflictException(
            'The drop target is no longer in this column. Refresh the board and try again.',
          );

        const index = input.anchorId
          ? anchorIndex + (input.placement === 'after' ? 1 : 0)
          : destination.length;
        destination.splice(index, 0, task);
        if (
          crossColumn ||
          original.some(({ id }, offset) => id !== destination[offset]?.id)
        ) {
          const source = crossColumn
            ? rows.filter(
                ({ status, id }) => status === task.status && id !== task.id,
              )
            : [];
          const positions: Position[] = [];
          for (const column of [destination, source]) {
            column.forEach((row, position) => {
              if (row.id !== task.id && row.position !== position)
                positions.push({ id: row.id, position });
            });
          }
          await this.writePositions(tx, task.projectId, positions);
          const [updated] = await tx
            .update(tasks)
            .set({ status: input.targetStatus, position: index })
            .where(
              and(eq(tasks.id, task.id), eq(tasks.projectId, task.projectId)),
            )
            .returning();
          if (!updated) throw new NotFoundException('Task not found');
          await this.taskService.recordStatusChange(
            tx,
            context,
            task.status,
            updated,
          );
        }
        return this.snapshot(
          tx,
          task.projectId,
          query,
          true,
          this.canManage(role, ownerId, context.actor),
          { id: boardId, columns },
        );
      },
    );
  }

  rename(
    context: BoardColumnParams & { actor: string },
    input: RenameColumnDto,
    query: BoardQueryDto,
  ) {
    return this.manage(context, query, async (tx, boardId) => {
      const [updated] = await tx
        .update(boardColumns)
        .set({ name: input.name })
        .where(
          and(
            eq(boardColumns.boardId, boardId),
            eq(boardColumns.id, context.columnId),
          ),
        )
        .returning({ id: boardColumns.id });
      if (!updated) throw new NotFoundException('Board column not found');
    });
  }

  reorder(context: Context, input: ReorderColumnsDto, query: BoardQueryDto) {
    return this.manage(context, query, async (tx, boardId, columns) => {
      const ids = input.columnIds.map((id) => id.toLowerCase());
      if (
        ids.length !== columns.length ||
        new Set(ids).size !== ids.length ||
        ids.some((id) => !columns.some((column) => column.id === id))
      )
        throw new BadRequestException(
          'Provide every column of this board exactly once',
        );
      const positions = new Map(
        columns.map(({ id, position }) => [id, position]),
      );
      for (const [position, id] of ids.entries()) {
        if (positions.get(id) !== position)
          await tx
            .update(boardColumns)
            .set({ position })
            .where(
              and(eq(boardColumns.boardId, boardId), eq(boardColumns.id, id)),
            );
      }
    });
  }

  private canManage(role: TeamRole, ownerId: string | null, actor: string) {
    return canManageProject({ createdById: ownerId }, role, actor);
  }

  private async manage(
    context: Context,
    query: BoardQueryDto,
    change: (
      tx: Transaction,
      boardId: string,
      columns: Column[],
    ) => Promise<void>,
  ) {
    return this.database.db.transaction(async (tx) => {
      const role = await lockTeamForMember(tx, context.teamId, context.actor);
      const { project } = await requireProjectAccess(
        tx,
        context.teamId,
        context.projectId,
        context.actor,
        role,
      );
      if (!canManageProject(project, role, context.actor))
        throw new ForbiddenException(
          'Only the project manager or a team admin can manage columns',
        );
      if (project.status === 'ARCHIVED')
        throw new ConflictException(
          'Restore the project before editing its board',
        );
      const board = await this.findBoard(tx, project.id);
      await change(tx, board.id, board.columns);
      return this.snapshot(tx, project.id, query, true, true);
    });
  }

  private async snapshot(
    tx: Transaction,
    projectId: string,
    query: BoardQueryDto,
    canEdit: boolean,
    canManage: boolean,
    initial?: { id: string; columns: Column[] },
  ) {
    const { id, columns } = initial ?? (await this.findBoard(tx, projectId));
    const filter = taskFilter(tx, projectId, query);
    const laneCounts = await tx
      .select({ status: tasks.status, total: count() })
      .from(tasks)
      .where(eq(tasks.projectId, projectId))
      .groupBy(tasks.status);
    const hasFilters = Boolean(
      query.search ||
      query.priority ||
      query.status ||
      query.label ||
      query.assignee ||
      query.overdue,
    );
    const filteredCounts = hasFilters
      ? await tx
          .select({ status: tasks.status, total: count() })
          .from(tasks)
          .where(filter)
          .groupBy(tasks.status)
      : laneCounts;
    const countByStatus = new Map(
      laneCounts.map((row) => [row.status, row.total]),
    );
    const matchByStatus = new Map(
      filteredCounts.map((row) => [row.status, row.total]),
    );
    // A transaction uses one PostgreSQL connection. Read each lane in turn.
    const lanes = [];
    for (const column of columns) {
      const total = countByStatus.get(column.status) ?? 0;
      const matching = matchByStatus.get(column.status) ?? 0;
      const lastPage = Math.max(1, Math.ceil(matching / query.limit));
      const page = Math.min(query[pageKey[column.status]], lastPage);
      const rows = matching
        ? await tx
            .select()
            .from(tasks)
            .where(and(filter, eq(tasks.status, column.status)))
            .orderBy(asc(tasks.position), asc(tasks.id))
            .limit(query.limit)
            .offset((page - 1) * query.limit)
        : [];
      lanes.push({
        column: {
          id: column.id,
          name: column.name,
          status: column.status,
          total,
          matching,
          page,
          lastPage,
        },
        rows,
      });
    }
    const cards = await this.taskService.cardViews(
      tx,
      lanes.flatMap(({ rows }) => rows),
    );
    const byStatus = new Map<Status, typeof cards>();
    for (const card of cards) {
      const lane = byStatus.get(card.status);
      if (lane) lane.push(card);
      else byStatus.set(card.status, [card]);
    }
    return {
      id,
      canEdit,
      canManage,
      limit: query.limit,
      columns: lanes.map(({ column }) => ({
        ...column,
        tasks: byStatus.get(column.status) ?? [],
      })),
    };
  }

  private async findBoard(tx: Transaction, projectId: string) {
    const [board] = await tx
      .select({ id: boards.id })
      .from(boards)
      .where(eq(boards.projectId, projectId));
    if (!board) throw new NotFoundException('Project board not found');
    const columns = await tx
      .select()
      .from(boardColumns)
      .where(eq(boardColumns.boardId, board.id))
      .orderBy(asc(boardColumns.position), asc(boardColumns.id));
    return { id: board.id, columns };
  }

  private async writePositions(
    tx: Transaction,
    projectId: string,
    positions: Position[],
  ) {
    if (!positions.length) return;
    const ids = positions.map(({ id }) => id);
    const ranks = positions.map(({ position }) => position);
    await tx.execute(sql`
      update ${tasks} as task
      set position = reordered.position
      from unnest(${sql.param(ids)}::uuid[], ${sql.param(ranks)}::integer[]) as reordered(id, position)
      where task.id = reordered.id and task.project_id = ${projectId}
    `);
  }
}
