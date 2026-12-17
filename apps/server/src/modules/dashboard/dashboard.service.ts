import { Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  lt,
  ne,
  sql,
} from 'drizzle-orm';
import { utcDate } from '../../common/calendar-date';
import { dashboardCacheRevisions } from '../../database/cache-revisions';
import { DatabaseService } from '../../database/database.service';
import {
  activities,
  taskAssignees,
  taskPriority,
  tasks,
  taskStatus,
  teams,
  users,
} from '../../database/schema';
import { CacheService, cacheKey } from '../../redis/cache.service';
import {
  visibleProjects,
  workspaceSnapshot,
} from '../projects/visible-projects';
import type { Transaction } from '../teams/team-access';

const day = 86_400_000;
const filteredCount = (
  condition: ReturnType<typeof eq> | ReturnType<typeof and>,
) => sql<number>`count(*) filter (where ${condition})`.mapWith(Number);

@Injectable()
export class DashboardService {
  constructor(
    private readonly database: DatabaseService,
    private readonly cache: CacheService,
  ) {}

  get(actor: string, now = new Date()) {
    const date = utcDate(now);
    return this.database.db.transaction(async (tx) => {
      const revisions = await dashboardCacheRevisions(tx, actor);
      const key =
        revisions && cacheKey('dashboard', [actor, date, ...revisions]);
      return this.cache.remember(key, 30, () => this.load(tx, actor, date));
    }, workspaceSnapshot);
  }

  private async load(tx: Transaction, actor: string, date: string) {
    const today = new Date(date + 'T00:00:00Z');
    const tomorrow = new Date(today.getTime() + day);
    const inSevenDays = new Date(today.getTime() + day * 7);
    const scope = visibleProjects(tx, actor);
    const current = ne(scope.status, 'ARCHIVED');
    const pending = ne(tasks.status, 'DONE');
    const [projectTotals] = await tx
      .select({
        totalProjects: count(),
        activeProjects: filteredCount(eq(scope.status, 'ACTIVE')),
      })
      .from(scope);
    const [taskTotals] = await tx
      .select({
        assignedTasks: count(),
        completedTasks: filteredCount(eq(tasks.status, 'DONE')),
        pendingTasks: filteredCount(pending),
        overdueTasks: filteredCount(and(pending, lt(tasks.dueAt, today))),
      })
      .from(taskAssignees)
      .innerJoin(tasks, eq(tasks.id, taskAssignees.taskId))
      .innerJoin(scope, eq(scope.id, tasks.projectId))
      .where(and(current, eq(taskAssignees.userId, actor)));
    const distribution = await tx
      .select({
        status: tasks.status,
        priority: tasks.priority,
        total: count(),
      })
      .from(tasks)
      .innerJoin(scope, eq(scope.id, tasks.projectId))
      .where(current)
      .groupBy(tasks.status, tasks.priority);
    const statuses = taskStatus.enumValues.map((key) => ({
      key,
      count: distribution.reduce(
        (sum, row) => sum + (row.status === key ? row.total : 0),
        0,
      ),
    }));
    const priorities = taskPriority.enumValues.map((key) => ({
      key,
      count: distribution.reduce(
        (sum, row) => sum + (row.priority === key ? row.total : 0),
        0,
      ),
    }));
    const fields = {
      id: tasks.id,
      teamId: scope.teamId,
      projectId: scope.id,
      projectName: scope.name,
      title: tasks.title,
      status: tasks.status,
      priority: tasks.priority,
      dueAt: tasks.dueAt,
    };
    const myRows = await tx
      .select(fields)
      .from(taskAssignees)
      .innerJoin(tasks, eq(tasks.id, taskAssignees.taskId))
      .innerJoin(scope, eq(scope.id, tasks.projectId))
      .where(and(current, pending, eq(taskAssignees.userId, actor)))
      .orderBy(
        sql`${tasks.dueAt} asc nulls last`,
        desc(tasks.priority),
        asc(tasks.id),
      )
      .limit(8);
    const dueSoon = and(
      current,
      pending,
      gte(tasks.dueAt, today),
      lt(tasks.dueAt, inSevenDays),
    );
    const [dueCount] = await tx
      .select({ total: count() })
      .from(tasks)
      .innerJoin(scope, eq(scope.id, tasks.projectId))
      .where(dueSoon);
    const soonRows = await tx
      .select(fields)
      .from(tasks)
      .innerJoin(scope, eq(scope.id, tasks.projectId))
      .where(dueSoon)
      .orderBy(asc(tasks.dueAt), desc(tasks.priority), asc(tasks.id))
      .limit(8);

    const projectPage = await tx
      .select()
      .from(scope)
      .where(current)
      .orderBy(desc(scope.updatedAt), asc(scope.id))
      .limit(6);
    const ids = projectPage.map(({ id }) => id);
    const projectCounts = ids.length
      ? await tx
          .select({
            id: tasks.projectId,
            total: count(),
            completed: filteredCount(eq(tasks.status, 'DONE')),
          })
          .from(tasks)
          .where(inArray(tasks.projectId, ids))
          .groupBy(tasks.projectId)
      : [];
    const countsByProject = new Map(projectCounts.map((row) => [row.id, row]));
    const projectProgress = projectPage.map(({ id, name, teamId, status }) => {
      const { total, completed } = countsByProject.get(id) ?? {
        total: 0,
        completed: 0,
      };
      return {
        id,
        name,
        teamId,
        status,
        total,
        completed,
        percent: total ? Math.round((completed / total) * 100) : 0,
      };
    });

    const recent = await tx
      .select({
        id: activities.id,
        actor: users.name,
        action: activities.action,
        at: activities.createdAt,
        teamId: scope.teamId,
        projectId: scope.id,
        projectName: scope.name,
      })
      .from(activities)
      .innerJoin(scope, eq(scope.id, activities.projectId))
      .leftJoin(users, eq(users.id, activities.actorId))
      .orderBy(desc(activities.createdAt), desc(activities.id))
      .limit(8);
    const completed = filteredCount(eq(activities.action, 'TASK_COMPLETED')).as(
      'completed',
    );
    const comments = filteredCount(eq(activities.action, 'COMMENT_CREATED')).as(
      'comments',
    );
    const contributions = await tx
      .select({
        teamId: teams.id,
        team: teams.name,
        userId: users.id,
        name: users.name,
        count: count(),
        completed,
        comments,
      })
      .from(activities)
      .innerJoin(scope, eq(scope.id, activities.projectId))
      .innerJoin(teams, eq(teams.id, scope.teamId))
      .innerJoin(users, eq(users.id, activities.actorId))
      .where(
        and(
          gte(activities.createdAt, new Date(today.getTime() - 29 * day)),
          lt(activities.createdAt, tomorrow),
          inArray(activities.action, [
            'TASK_CREATED',
            'TASK_COMPLETED',
            'COMMENT_CREATED',
          ]),
        ),
      )
      .groupBy(teams.id, users.id)
      .orderBy(
        desc(count()),
        asc(teams.name),
        asc(users.name),
        asc(teams.id),
        asc(users.id),
      )
      .limit(12);

    const toDate = ({ dueAt, ...task }: (typeof myRows)[number]) => ({
      ...task,
      dueDate: dueAt ? utcDate(dueAt) : null,
      overdue: Boolean(dueAt && dueAt < today && task.status !== 'DONE'),
    });
    return {
      stats: {
        totalProjects: projectTotals?.totalProjects ?? 0,
        activeProjects: projectTotals?.activeProjects ?? 0,
        assignedTasks: taskTotals?.assignedTasks ?? 0,
        completedTasks: taskTotals?.completedTasks ?? 0,
        pendingTasks: taskTotals?.pendingTasks ?? 0,
        overdueTasks: taskTotals?.overdueTasks ?? 0,
        upcomingDeadlines: dueCount?.total ?? 0,
      },
      statuses,
      priorities,
      projectProgress,
      recent: recent.map(({ at, ...event }) => ({
        ...event,
        at: at.toISOString(),
      })),
      contributions,
      myTasks: myRows.map(toDate),
      upcoming: soonRows.map(toDate),
    };
  }
}
