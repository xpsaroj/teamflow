import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, gte, lt, lte, ne, sql } from 'drizzle-orm';
import { calendarDate, utcDate } from '../../common/calendar-date';
import { paginated } from '../../common/pagination';
import { DatabaseService } from '../../database/database.service';
import { tasks } from '../../database/schema';
import {
  visibleProjects,
  workspaceSnapshot,
} from '../projects/visible-projects';
import type { CalendarQuery } from './calendar.dto';

const day = 86_400_000;

@Injectable()
export class CalendarService {
  constructor(private readonly database: DatabaseService) {}

  get(actor: string, query: CalendarQuery, now = new Date()) {
    const start = calendarDate(query.from, null);
    const end = calendarDate(query.to, null);
    const selected = calendarDate(query.date, null);
    if (
      !start ||
      !end ||
      !selected ||
      start >= end ||
      end.getTime() - start.getTime() > day * 42 ||
      selected < start ||
      selected >= end
    )
      throw new BadRequestException(
        'Choose a calendar range of up to 42 days containing the selected date',
      );
    const today = new Date(utcDate(now) + 'T00:00:00Z');
    return this.database.db.transaction(async (tx) => {
      const scope = visibleProjects(tx, actor);
      const current = ne(scope.status, 'ARCHIVED');
      const projects = await tx
        .select({ id: scope.id, name: scope.name, teamId: scope.teamId })
        .from(scope)
        .where(current)
        .orderBy(asc(scope.name), asc(scope.id));
      const projectId = query.projectId?.toLowerCase();
      if (projectId && !projects.some(({ id }) => id === projectId))
        throw new NotFoundException('Project not found');
      const filter = and(
        current,
        projectId ? eq(scope.id, projectId) : undefined,
      );
      const fields = {
        id: tasks.id,
        title: tasks.title,
        priority: tasks.priority,
        status: tasks.status,
        projectId: tasks.projectId,
        teamId: scope.teamId,
        projectName: scope.name,
        dueAt: tasks.dueAt,
      };
      const date = sql`(${tasks.dueAt} at time zone 'UTC')::date`;
      const ranked = tx
        .select({
          ...fields,
          calendarDay: date.as('calendar_day'),
          position:
            sql<number>`row_number() over (partition by ${date} order by ${tasks.priority} desc, ${tasks.dueAt}, ${tasks.id})`.as(
              'position',
            ),
          dayTotal: sql<number>`count(*) over (partition by ${date})`
            .mapWith(Number)
            .as('day_total'),
        })
        .from(tasks)
        .innerJoin(scope, eq(scope.id, tasks.projectId))
        .where(and(filter, gte(tasks.dueAt, start), lt(tasks.dueAt, end)))
        .as('ranked');
      const preview = await tx
        .select()
        .from(ranked)
        .where(lte(ranked.position, 3))
        .orderBy(asc(ranked.calendarDay), asc(ranked.position));
      const selectedFilter = and(
        filter,
        gte(tasks.dueAt, selected),
        lt(tasks.dueAt, new Date(selected.getTime() + day)),
      );
      const agendaRows = await tx
        .select(fields)
        .from(tasks)
        .innerJoin(scope, eq(scope.id, tasks.projectId))
        .where(selectedFilter)
        .orderBy(desc(tasks.priority), asc(tasks.dueAt), asc(tasks.id))
        .limit(query.limit)
        .offset(query.offset);
      const upcoming = await tx
        .select(fields)
        .from(tasks)
        .innerJoin(scope, eq(scope.id, tasks.projectId))
        .where(
          and(
            filter,
            ne(tasks.status, 'DONE'),
            gte(tasks.dueAt, today),
            lt(tasks.dueAt, new Date(today.getTime() + 14 * day)),
          ),
        )
        .orderBy(asc(tasks.dueAt), desc(tasks.priority), asc(tasks.id))
        .limit(8);
      const asDeadline = ({
        dueAt,
        id,
        title,
        priority,
        status,
        projectId,
        teamId,
        projectName,
      }: (typeof agendaRows)[number]) => {
        if (!dueAt) throw new Error('Calendar entry is missing a due date');
        return {
          id,
          title,
          priority,
          status,
          projectId,
          teamId,
          projectName,
          dueDate: utcDate(dueAt),
          overdue: status !== 'DONE' && dueAt < today,
        };
      };
      const days = new Map<
        string,
        { date: string; total: number; tasks: ReturnType<typeof asDeadline>[] }
      >();
      for (const row of preview) {
        const task = asDeadline(row);
        const existing = days.get(task.dueDate);
        if (existing) existing.tasks.push(task);
        else
          days.set(task.dueDate, {
            date: task.dueDate,
            total: row.dayTotal,
            tasks: [task],
          });
      }
      return {
        projects,
        days: [...days.values()],
        today: utcDate(today),
        agenda: paginated(
          agendaRows.map(asDeadline),
          query,
          days.get(query.date)?.total ?? 0,
        ),
        upcoming: upcoming.map(asDeadline),
      };
    }, workspaceSnapshot);
  }
}
