import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  lt,
  max,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { calendarDate, utcDate } from '../../common/calendar-date';
import { paginated, type PaginationDto } from '../../common/pagination';
import { DatabaseService } from '../../database/database.service';
import {
  activities,
  labels,
  notifications,
  projectMembers,
  taskAssignees,
  taskAttachments,
  taskChecklistItems,
  taskChecklists,
  taskLabels,
  tasks,
  taskAttachmentContents,
  users,
} from '../../database/schema';
import { requireProjectAccess } from '../projects/project-access';
import {
  lockTeamForMember,
  type TeamRole,
  type Transaction,
} from '../teams/team-access';
import type {
  CreateTaskDto,
  LabelInputDto,
  ProjectTaskParams,
  Status,
  TaskInputDto,
  TaskListDto,
  TaskParams,
} from './tasks.dto';

type Task = typeof tasks.$inferSelect;
type Label = Pick<typeof labels.$inferSelect, 'id' | 'name' | 'color'>;
type Assignee = { id: string; name: string };
type Context = ProjectTaskParams & { actor: string };

const readSnapshot = {
  isolationLevel: 'repeatable read',
  accessMode: 'read only',
} as const;
const assigneeFields = { id: users.id, name: users.name };
const labelFields = { id: labels.id, name: labels.name, color: labels.color };
const attachmentFields = {
  id: taskAttachments.id,
  fileName: taskAttachments.fileName,
  sizeBytes: taskAttachments.sizeBytes,
  createdAt: taskAttachments.createdAt,
  uploadedById: taskAttachments.uploadedById,
};

function dates(input: TaskInputDto, current?: Task) {
  const startAt = calendarDate(input.startDate, current?.startAt ?? null);
  const dueAt = calendarDate(input.dueDate, current?.dueAt ?? null);
  if (startAt && dueAt && startAt > dueAt)
    throw new BadRequestException(
      'Due date must be on or after the start date',
    );
  return { startAt, dueAt };
}

function taskView(task: Task, assignees: Assignee[] = [], tags: Label[] = []) {
  return {
    ...task,
    startAt: undefined,
    dueAt: undefined,
    startDate: task.startAt ? utcDate(task.startAt) : null,
    dueDate: task.dueAt ? utcDate(task.dueAt) : null,
    overdue:
      task.status !== 'DONE' &&
      !!task.dueAt &&
      utcDate(task.dueAt) < utcDate(new Date()),
    assignees,
    labels: tags,
  };
}

export function taskFilter(
  tx: Transaction,
  projectId: string,
  query: Pick<
    TaskListDto,
    'search' | 'status' | 'priority' | 'overdue' | 'assignee' | 'label'
  >,
) {
  const term = query.search?.replace(/[\\%_]/g, '\\$&');
  return and(
    eq(tasks.projectId, projectId),
    term
      ? or(
          ilike(tasks.title, '%' + term + '%'),
          ilike(tasks.description, '%' + term + '%'),
        )
      : undefined,
    query.status ? eq(tasks.status, query.status) : undefined,
    query.priority ? eq(tasks.priority, query.priority) : undefined,
    query.overdue
      ? and(
          ne(tasks.status, 'DONE'),
          lt(tasks.dueAt, new Date(utcDate(new Date()) + 'T00:00:00Z')),
        )
      : undefined,
    query.assignee
      ? exists(
          tx
            .select({ id: taskAssignees.id })
            .from(taskAssignees)
            .where(
              and(
                eq(taskAssignees.taskId, tasks.id),
                eq(taskAssignees.userId, query.assignee),
              ),
            ),
        )
      : undefined,
    query.label
      ? exists(
          tx
            .select({ id: taskLabels.id })
            .from(taskLabels)
            .where(
              and(
                eq(taskLabels.taskId, tasks.id),
                eq(taskLabels.labelId, query.label),
              ),
            ),
        )
      : undefined,
  );
}

@Injectable()
export class TasksService {
  constructor(private readonly database: DatabaseService) {}

  async list(context: Context, query: TaskListDto) {
    return this.database.db.transaction(async (tx) => {
      await requireProjectAccess(
        tx,
        context.teamId,
        context.projectId,
        context.actor,
      );
      const filter = taskFilter(tx, context.projectId, query);
      const sorts = {
        updated: desc(tasks.updatedAt),
        due: sql`${tasks.dueAt} asc nulls last`,
        priority: desc(tasks.priority),
        title: asc(sql`lower(${tasks.title})`),
      };
      const rows = await tx
        .select()
        .from(tasks)
        .where(filter)
        .orderBy(sorts[query.sort], asc(tasks.id))
        .limit(query.limit)
        .offset(query.offset);
      return paginated(
        await this.cardViews(tx, rows),
        query,
        await tx.$count(tasks, filter),
      );
    }, readSnapshot);
  }

  async cardViews(tx: Transaction, rows: Task[]) {
    const { assignees, tags } = await this.relations(
      tx,
      rows.map(({ id }) => id),
    );
    return rows.map((task) =>
      taskView(task, assignees.get(task.id), tags.get(task.id)),
    );
  }

  async get(context: Context & TaskParams) {
    return this.readTask(context, async (tx, task, role, ownerId, archived) => {
      const people = await this.relations(tx, [task.id]);
      const [parent] = task.parentTaskId
        ? await tx
            .select({ id: tasks.id, title: tasks.title })
            .from(tasks)
            .where(eq(tasks.id, task.parentTaskId))
        : [];
      const subtasks = await tx
        .select({ id: tasks.id, title: tasks.title, status: tasks.status })
        .from(tasks)
        .where(eq(tasks.parentTaskId, task.id))
        .orderBy(asc(tasks.createdAt), asc(tasks.id));
      const lists = await tx
        .select({ id: taskChecklists.id, title: taskChecklists.title })
        .from(taskChecklists)
        .where(eq(taskChecklists.taskId, task.id))
        .orderBy(asc(taskChecklists.position), asc(taskChecklists.id));
      const items = lists.length
        ? await tx
            .select({
              id: taskChecklistItems.id,
              checklistId: taskChecklistItems.checklistId,
              text: taskChecklistItems.text,
              completed: taskChecklistItems.completed,
            })
            .from(taskChecklistItems)
            .where(
              inArray(
                taskChecklistItems.checklistId,
                lists.map(({ id }) => id),
              ),
            )
            .orderBy(
              asc(taskChecklistItems.position),
              asc(taskChecklistItems.id),
            )
        : [];
      const groupedItems = new Map<string, typeof items>();
      for (const item of items) {
        const group = groupedItems.get(item.checklistId);
        if (group) group.push(item);
        else groupedItems.set(item.checklistId, [item]);
      }
      const attachments = await tx
        .select({
          ...attachmentFields,
          available: sql<boolean>`${taskAttachmentContents.attachmentId} is not null`,
        })
        .from(taskAttachments)
        .leftJoin(
          taskAttachmentContents,
          eq(taskAttachmentContents.attachmentId, taskAttachments.id),
        )
        .where(eq(taskAttachments.taskId, task.id))
        .orderBy(asc(taskAttachments.createdAt), asc(taskAttachments.id));
      return {
        ...taskView(
          task,
          people.assignees.get(task.id),
          people.tags.get(task.id),
        ),
        parent: parent ?? null,
        subtasks,
        checklists: lists.map((list) => ({
          ...list,
          items: groupedItems.get(list.id) ?? [],
        })),
        attachments: attachments.map(({ uploadedById, ...file }) => ({
          ...file,
          canRemove:
            !archived &&
            (uploadedById === context.actor ||
              role === 'ADMIN' ||
              ownerId === context.actor),
        })),
        canEdit: !archived,
        canDelete:
          !archived && this.canDelete(task, role, ownerId, context.actor),
      };
    });
  }

  async create(context: Context, input: CreateTaskDto) {
    const title = input.title;
    if (!title) throw new BadRequestException('Task title is required');
    return this.writeProject(context, async (tx) => {
      if (input.parentTaskId) {
        const parent = await this.findTask(
          tx,
          context.projectId,
          input.parentTaskId,
        );
        if (parent.parentTaskId)
          throw new BadRequestException(
            'Create subtasks under a top-level task',
          );
      }
      const status = input.status ?? 'BACKLOG';
      const [task] = await tx
        .insert(tasks)
        .values({
          title,
          status,
          projectId: context.projectId,
          createdById: context.actor,
          parentTaskId: input.parentTaskId,
          priority: input.priority,
          description: input.description || null,
          position: await this.nextPosition(tx, context.projectId, status),
          ...dates(input),
        })
        .returning();
      if (!task) throw new Error('Task insert returned no row');
      const assigned = await this.setAssignees(tx, task, input.assigneeIds);
      const tags = await this.setLabels(tx, task, input.labelIds);
      await this.record(tx, context, task.id, 'TASK_CREATED', { title });
      await this.assignmentEvent(tx, context, task, assigned);
      if (task.status === 'DONE')
        await this.record(tx, context, task.id, 'TASK_COMPLETED');
      return taskView(task, assigned.current, tags);
    });
  }

  async update(context: Context & TaskParams, input: TaskInputDto) {
    return this.writeTask(context, async (tx, task) => {
      const statusChanged =
        input.status !== undefined && input.status !== task.status;
      const [updated] = await tx
        .update(tasks)
        .set({
          title: input.title,
          description:
            input.description === undefined
              ? undefined
              : input.description || null,
          priority: input.priority,
          status: input.status,
          position:
            statusChanged && input.status
              ? await this.nextPosition(tx, task.projectId, input.status)
              : undefined,
          ...dates(input, task),
        })
        .where(eq(tasks.id, task.id))
        .returning();
      if (!updated) throw new NotFoundException('Task not found');
      const assigned = await this.setAssignees(tx, task, input.assigneeIds);
      const tags = await this.setLabels(tx, task, input.labelIds);
      await this.assignmentEvent(tx, context, updated, assigned);
      if (statusChanged)
        await this.recordStatusChange(
          tx,
          context,
          task.status,
          updated,
          assigned.current.map(({ id }) => id),
        );
      if (task.priority !== updated.priority)
        await this.record(tx, context, task.id, 'TASK_PRIORITY_CHANGED', {
          from: task.priority,
          to: updated.priority,
        });
      if (
        task.title !== updated.title ||
        task.description !== updated.description ||
        task.startAt?.getTime() !== updated.startAt?.getTime() ||
        task.dueAt?.getTime() !== updated.dueAt?.getTime()
      )
        await this.record(tx, context, task.id, 'TASK_UPDATED');
      return taskView(updated, assigned.current, tags);
    });
  }

  async remove(context: Context & TaskParams) {
    await this.writeTask(context, async (tx, task, role, ownerId) => {
      if (!this.canDelete(task, role, ownerId, context.actor))
        throw new ForbiddenException(
          'Only the task creator, project owner or a team admin can delete this task',
        );
      await this.record(tx, context, task.id, 'TASK_DELETED', {
        title: task.title,
      });
      await tx.delete(tasks).where(eq(tasks.id, task.id));
    });
  }

  async labelList(context: Context) {
    return this.database.db.transaction(async (tx) => {
      await requireProjectAccess(
        tx,
        context.teamId,
        context.projectId,
        context.actor,
      );
      return tx
        .select(labelFields)
        .from(labels)
        .where(eq(labels.projectId, context.projectId))
        .orderBy(asc(labels.name), asc(labels.id));
    }, readSnapshot);
  }

  async createLabel(context: Context, input: LabelInputDto) {
    return this.writeProject(context, async (tx) => {
      if (
        (await tx.$count(labels, eq(labels.projectId, context.projectId))) >=
        100
      )
        throw new ConflictException('This project has reached its label limit');
      const [label] = await tx
        .insert(labels)
        .values({
          projectId: context.projectId,
          name: input.name,
          color: input.color,
        })
        .onConflictDoNothing()
        .returning(labelFields);
      if (!label)
        throw new ConflictException(
          'This project already has a label with that name',
        );
      return label;
    });
  }

  async activity(context: Context & TaskParams, query: PaginationDto) {
    return this.readTask(context, async (tx, task) => {
      const filter = and(
        eq(activities.projectId, context.projectId),
        eq(activities.resourceType, 'task'),
        eq(activities.resourceId, task.id),
      );
      const rows = await tx
        .select({
          id: activities.id,
          action: activities.action,
          actor: users.name,
          metadata: activities.metadata,
          createdAt: activities.createdAt,
        })
        .from(activities)
        .leftJoin(users, eq(activities.actorId, users.id))
        .where(filter)
        .orderBy(desc(activities.createdAt), desc(activities.id))
        .limit(query.limit)
        .offset(query.offset);
      return paginated(rows, query, await tx.$count(activities, filter));
    });
  }

  async readTask<T>(
    context: Context & TaskParams,
    work: (
      tx: Transaction,
      task: Task,
      role: TeamRole,
      ownerId: string | null,
      archived: boolean,
    ) => Promise<T>,
  ) {
    return this.database.db.transaction(async (tx) => {
      const { project, role } = await requireProjectAccess(
        tx,
        context.teamId,
        context.projectId,
        context.actor,
      );
      return work(
        tx,
        await this.findTask(tx, project.id, context.taskId),
        role,
        project.createdById,
        project.status === 'ARCHIVED',
      );
    }, readSnapshot);
  }

  async writeTask<T>(
    context: Context & TaskParams,
    work: (
      tx: Transaction,
      task: Task,
      role: TeamRole,
      ownerId: string | null,
    ) => Promise<T>,
  ) {
    return this.writeProject(context, async (tx, role, ownerId) =>
      work(
        tx,
        await this.findTask(tx, context.projectId, context.taskId),
        role,
        ownerId,
      ),
    );
  }

  private async writeProject<T>(
    context: Context,
    work: (
      tx: Transaction,
      role: TeamRole,
      ownerId: string | null,
    ) => Promise<T>,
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
      if (project.status === 'ARCHIVED')
        throw new ConflictException(
          'Restore the project before modifying its tasks',
        );
      return work(tx, role, project.createdById);
    });
  }

  private async findTask(tx: Transaction, projectId: string, taskId: string) {
    const [task] = await tx
      .select()
      .from(tasks)
      .where(and(eq(tasks.projectId, projectId), eq(tasks.id, taskId)));
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  private canDelete(
    task: Task,
    role: TeamRole,
    ownerId: string | null,
    actor: string,
  ) {
    return role === 'ADMIN' || actor === ownerId || actor === task.createdById;
  }

  private async nextPosition(
    tx: Transaction,
    projectId: string,
    status: Status,
  ) {
    const [row] = await tx
      .select({ position: max(tasks.position) })
      .from(tasks)
      .where(and(eq(tasks.projectId, projectId), eq(tasks.status, status)));
    return (row?.position ?? -1) + 1;
  }

  private async relations(tx: Transaction, ids: string[]) {
    const assignees = new Map<string, Assignee[]>();
    const tags = new Map<string, Label[]>();
    if (ids.length) {
      const people = await tx
        .select({ taskId: taskAssignees.taskId, ...assigneeFields })
        .from(taskAssignees)
        .innerJoin(users, eq(users.id, taskAssignees.userId))
        .where(inArray(taskAssignees.taskId, ids))
        .orderBy(asc(users.name), asc(users.id));
      const assignedLabels = await tx
        .select({ taskId: taskLabels.taskId, ...labelFields })
        .from(taskLabels)
        .innerJoin(labels, eq(labels.id, taskLabels.labelId))
        .where(inArray(taskLabels.taskId, ids))
        .orderBy(asc(labels.name), asc(labels.id));
      for (const { taskId, ...person } of people) {
        const group = assignees.get(taskId);
        if (group) group.push(person);
        else assignees.set(taskId, [person]);
      }
      for (const { taskId, ...label } of assignedLabels) {
        const group = tags.get(taskId);
        if (group) group.push(label);
        else tags.set(taskId, [label]);
      }
    }
    return { assignees, tags };
  }

  private async setAssignees(tx: Transaction, task: Task, ids?: string[]) {
    const previous = await tx
      .select(assigneeFields)
      .from(taskAssignees)
      .innerJoin(users, eq(users.id, taskAssignees.userId))
      .where(eq(taskAssignees.taskId, task.id))
      .orderBy(asc(users.name), asc(users.id));
    if (ids === undefined) return { current: previous, added: [], removed: [] };
    const current = ids.length
      ? await tx
          .select(assigneeFields)
          .from(projectMembers)
          .innerJoin(users, eq(users.id, projectMembers.userId))
          .where(
            and(
              eq(projectMembers.projectId, task.projectId),
              inArray(projectMembers.userId, ids),
            ),
          )
          .orderBy(asc(users.name), asc(users.id))
      : [];
    if (current.length !== ids.length)
      throw new BadRequestException(
        'Choose assignees who are members of this project',
      );
    const idSet = new Set(current.map(({ id }) => id));
    const previousIds = new Set(previous.map(({ id }) => id));
    const added = current
      .filter(({ id }) => !previousIds.has(id))
      .map(({ id }) => id);
    const removed = previous
      .filter(({ id }) => !idSet.has(id))
      .map(({ id }) => id);
    if (removed.length)
      await tx
        .delete(taskAssignees)
        .where(
          and(
            eq(taskAssignees.taskId, task.id),
            inArray(taskAssignees.userId, removed),
          ),
        );
    if (added.length)
      await tx.insert(taskAssignees).values(
        added.map((userId) => ({
          taskId: task.id,
          projectId: task.projectId,
          userId,
        })),
      );
    return { current, added, removed };
  }

  private async setLabels(tx: Transaction, task: Task, ids?: string[]) {
    if (ids === undefined)
      return tx
        .select(labelFields)
        .from(taskLabels)
        .innerJoin(labels, eq(labels.id, taskLabels.labelId))
        .where(eq(taskLabels.taskId, task.id))
        .orderBy(asc(labels.name), asc(labels.id));
    const current = ids.length
      ? await tx
          .select(labelFields)
          .from(labels)
          .where(
            and(eq(labels.projectId, task.projectId), inArray(labels.id, ids)),
          )
          .orderBy(asc(labels.name), asc(labels.id))
      : [];
    if (current.length !== ids.length)
      throw new BadRequestException('Choose labels from this project');
    await tx.delete(taskLabels).where(eq(taskLabels.taskId, task.id));
    if (current.length)
      await tx.insert(taskLabels).values(
        current.map(({ id: labelId }) => ({
          taskId: task.id,
          projectId: task.projectId,
          labelId,
        })),
      );
    return current;
  }

  async recordStatusChange(
    tx: Transaction,
    context: Context,
    from: Status,
    task: Task,
    recipients?: string[],
  ) {
    if (from === task.status) return;
    const event = await this.record(
      tx,
      context,
      task.id,
      'TASK_STATUS_CHANGED',
      {
        from,
        to: task.status,
      },
    );
    const assignees =
      recipients ??
      (
        await tx
          .select({ id: taskAssignees.userId })
          .from(taskAssignees)
          .where(eq(taskAssignees.taskId, task.id))
      ).map(({ id }) => id);
    await this.notify(
      tx,
      context,
      task,
      event,
      'TASK_STATUS_CHANGED',
      assignees,
    );
    if (task.status === 'DONE')
      await this.record(tx, context, task.id, 'TASK_COMPLETED');
  }

  private async assignmentEvent(
    tx: Transaction,
    context: Context,
    task: Task,
    { added, removed }: { added: string[]; removed: string[] },
  ) {
    if (!added.length && !removed.length) return;
    const event = await this.record(
      tx,
      context,
      task.id,
      'TASK_ASSIGNMENT_CHANGED',
      { added, removed },
    );
    await this.notify(tx, context, task, event, 'TASK_ASSIGNED', added);
    await this.notify(tx, context, task, event, 'TASK_REASSIGNED', removed);
  }

  private async record(
    tx: Transaction,
    context: Context,
    taskId: string,
    action: string,
    metadata: Record<string, unknown> = {},
  ) {
    const [activity] = await tx
      .insert(activities)
      .values({
        teamId: context.teamId,
        projectId: context.projectId,
        actorId: context.actor,
        action,
        resourceType: 'task',
        resourceId: taskId,
        metadata,
        createdAt: sql`clock_timestamp()`,
      })
      .returning({ id: activities.id });
    if (!activity) throw new Error('Activity insert returned no row');
    return activity.id;
  }

  private async notify(
    tx: Transaction,
    context: Context,
    task: Task,
    event: string,
    type: 'TASK_ASSIGNED' | 'TASK_REASSIGNED' | 'TASK_STATUS_CHANGED',
    recipients: string[],
  ) {
    const recipientsOtherThanActor = recipients.filter(
      (id) => id !== context.actor,
    );
    if (!recipientsOtherThanActor.length) return;
    const titles = {
      TASK_ASSIGNED: 'You were assigned a task',
      TASK_REASSIGNED: 'You were removed from a task',
      TASK_STATUS_CHANGED: 'An assigned task changed status',
    };
    await tx
      .insert(notifications)
      .values(
        recipientsOtherThanActor.map((recipientId) => ({
          recipientId,
          type,
          title: titles[type],
          body: task.title,
          resourceType: 'task',
          resourceId: task.id,
          dedupeKey: type + ':' + event,
        })),
      )
      .onConflictDoNothing();
  }
}
