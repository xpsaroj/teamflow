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
  count,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  ne,
  notExists,
  or,
} from 'drizzle-orm';
import { paginated, type PaginationDto } from '../../common/pagination';
import { DatabaseService } from '../../database/database.service';
import {
  activities,
  boardColumns,
  boards,
  projectMembers,
  projects,
  tasks,
  taskStatus,
  teamMembers,
  users,
} from '../../database/schema';
import { defaultBoardColumns } from '../boards/default-columns';
import {
  lockTeamForMember,
  requireMembership,
  type TeamRole,
  type Transaction,
} from '../teams/team-access';
import type {
  CandidateListDto,
  ProjectInputDto,
  ProjectListDto,
} from './projects.dto';

type Project = typeof projects.$inferSelect;
type Database = DatabaseService['db'];
type TaskStatus = (typeof taskStatus.enumValues)[number];

function canManage(project: Project, role: TeamRole, actor: string): boolean {
  return (
    role === 'ADMIN' ||
    (role === 'PROJECT_MANAGER' && project.createdById === actor)
  );
}

function dateValue(
  input: string | null | undefined,
  current: Date | null,
): Date | null {
  if (input === undefined) {
    return current
      ? new Date(current.toISOString().slice(0, 10) + 'T00:00:00.000Z')
      : null;
  }
  if (input === null) return null;
  const date = new Date(input + 'T00:00:00.000Z');
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() < 1 ||
    date.toISOString().slice(0, 10) !== input
  ) {
    throw new BadRequestException('Choose a valid calendar date');
  }
  return date;
}

function projectDates(input: ProjectInputDto, current?: Project) {
  const startAt = dateValue(input.startDate, current?.startAt ?? null);
  const dueAt = dateValue(input.dueDate, current?.dueAt ?? null);
  if (startAt && dueAt && startAt > dueAt) {
    throw new BadRequestException(
      'Deadline must be on or after the start date',
    );
  }
  return { startAt, dueAt };
}

function projectView(
  project: Project,
  role: TeamRole,
  actor: string,
  rows: TaskCount[] = [],
) {
  const counts: Record<TaskStatus, number> = {
    BACKLOG: 0,
    TODO: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    DONE: 0,
  };
  let total = 0;
  for (const row of rows) {
    counts[row.status] = row.total;
    total += row.total;
  }
  return {
    id: project.id,
    teamId: project.teamId,
    name: project.name,
    description: project.description,
    ownerId: project.createdById,
    status: project.status,
    startDate: project.startAt?.toISOString().slice(0, 10) ?? null,
    dueDate: project.dueAt?.toISOString().slice(0, 10) ?? null,
    canManage: canManage(project, role, actor),
    progress: {
      counts,
      total,
      completed: counts.DONE,
      percent: total ? Math.round((counts.DONE * 100) / total) : 0,
    },
  };
}

type TaskCount = { projectId: string; status: TaskStatus; total: number };

@Injectable()
export class ProjectsService {
  constructor(private readonly database: DatabaseService) {}

  async list(teamId: string, actor: string, query: ProjectListDto) {
    return this.database.db.transaction(
      async (tx) => {
        const role = await requireMembership(tx, teamId, actor);
        const filter = and(
          eq(projects.teamId, teamId),
          query.view === 'archived'
            ? eq(projects.status, 'ARCHIVED')
            : ne(projects.status, 'ARCHIVED'),
          role === 'ADMIN'
            ? undefined
            : or(
                eq(projects.createdById, actor),
                exists(this.membershipQuery(tx, actor)),
              ),
        );
        const rows = await tx
          .select()
          .from(projects)
          .where(filter)
          .orderBy(desc(projects.updatedAt), asc(projects.id))
          .limit(query.limit)
          .offset(query.offset);
        const total = await tx.$count(projects, filter);
        const progress = await this.taskCounts(
          tx,
          rows.map(({ id }) => id),
        );
        const byProject = new Map<string, TaskCount[]>();
        for (const row of progress) {
          const grouped = byProject.get(row.projectId);
          if (grouped) grouped.push(row);
          else byProject.set(row.projectId, [row]);
        }
        return {
          ...paginated(
            rows.map((project) =>
              projectView(project, role, actor, byProject.get(project.id)),
            ),
            query,
            total,
          ),
          permissions: { canCreate: role !== 'TEAM_MEMBER' },
        };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  async create(teamId: string, actor: string, input: ProjectInputDto) {
    const { name } = input;
    if (!name) throw new BadRequestException('Project name is required');
    const dates = projectDates(input);
    return this.database.db.transaction(async (tx) => {
      const role = await lockTeamForMember(tx, teamId, actor);
      if (role === 'TEAM_MEMBER')
        throw new ForbiddenException(
          'Only team admins and project managers can create projects',
        );
      const [project] = await tx
        .insert(projects)
        .values({
          teamId,
          createdById: actor,
          name,
          description: input.description || null,
          status: input.status,
          ...dates,
        })
        .returning();
      if (!project) throw new Error('Project insert returned no row');
      await tx
        .insert(projectMembers)
        .values({ projectId: project.id, teamId, userId: actor });
      const [board] = await tx
        .insert(boards)
        .values({ projectId: project.id })
        .returning({ id: boards.id });
      if (!board) throw new Error('Board insert returned no row');
      await tx.insert(boardColumns).values(defaultBoardColumns(board.id));
      await tx.insert(activities).values({
        teamId,
        projectId: project.id,
        actorId: actor,
        action: 'PROJECT_CREATED',
        resourceType: 'project',
        resourceId: project.id,
      });
      return projectView(project, role, actor);
    });
  }

  async get(teamId: string, projectId: string, actor: string) {
    return this.database.db.transaction(
      async (tx) => {
        const { project, role } = await this.requireRead(
          tx,
          teamId,
          projectId,
          actor,
        );
        return projectView(
          project,
          role,
          actor,
          await this.taskCounts(tx, [projectId]),
        );
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  async update(
    teamId: string,
    projectId: string,
    actor: string,
    input: ProjectInputDto,
  ) {
    return this.database.db.transaction(async (tx) => {
      const { project, role } = await this.requireWrite(
        tx,
        teamId,
        projectId,
        actor,
      );
      this.requireCurrent(project);
      const [updated] = await tx
        .update(projects)
        .set({
          name: input.name,
          status: input.status,
          description:
            input.description === undefined
              ? undefined
              : input.description || null,
          ...projectDates(input, project),
        })
        .where(eq(projects.id, projectId))
        .returning();
      if (!updated) throw new NotFoundException('Project not found');
      return projectView(
        updated,
        role,
        actor,
        await this.taskCounts(tx, [projectId]),
      );
    });
  }

  async setArchived(
    teamId: string,
    projectId: string,
    actor: string,
    archived: boolean,
  ) {
    return this.database.db.transaction(async (tx) => {
      const { project } = await this.requireWrite(tx, teamId, projectId, actor);
      if ((project.status === 'ARCHIVED') === archived) return;
      await tx
        .update(projects)
        .set({
          status: archived
            ? 'ARCHIVED'
            : (project.statusBeforeArchive ?? 'PLANNING'),
          statusBeforeArchive: archived ? project.status : null,
        })
        .where(eq(projects.id, projectId));
    });
  }

  async delete(teamId: string, projectId: string, actor: string) {
    await this.database.db.transaction(async (tx) => {
      await this.requireWrite(tx, teamId, projectId, actor);
      await tx.delete(projects).where(eq(projects.id, projectId));
    });
  }

  async members(
    teamId: string,
    projectId: string,
    actor: string,
    query: PaginationDto,
  ) {
    return this.database.db.transaction(
      async (tx) => {
        await this.requireRead(tx, teamId, projectId, actor);
        const filter = eq(projectMembers.projectId, projectId);
        const rows = await tx
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            role: teamMembers.role,
          })
          .from(projectMembers)
          .innerJoin(users, eq(users.id, projectMembers.userId))
          .innerJoin(
            teamMembers,
            and(
              eq(teamMembers.teamId, teamId),
              eq(teamMembers.userId, users.id),
            ),
          )
          .where(filter)
          .orderBy(asc(users.name), asc(users.id))
          .limit(query.limit)
          .offset(query.offset);
        return paginated(rows, query, await tx.$count(projectMembers, filter));
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  async candidates(
    teamId: string,
    projectId: string,
    actor: string,
    query: CandidateListDto,
  ) {
    return this.database.db.transaction(
      async (tx) => {
        const { project, role } = await this.requireRead(
          tx,
          teamId,
          projectId,
          actor,
        );
        if (!canManage(project, role, actor))
          throw new ForbiddenException(
            'Only the project manager or a team admin can manage project members',
          );
        const search = query.search?.replace(/[\\%_]/g, '\\$&');
        const filter = and(
          eq(teamMembers.teamId, teamId),
          notExists(
            tx
              .select({ id: projectMembers.id })
              .from(projectMembers)
              .where(
                and(
                  eq(projectMembers.projectId, projectId),
                  eq(projectMembers.userId, users.id),
                ),
              ),
          ),
          search
            ? or(
                ilike(users.name, '%' + search + '%'),
                ilike(users.email, '%' + search + '%'),
              )
            : undefined,
        );
        const rows = await tx
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            role: teamMembers.role,
          })
          .from(teamMembers)
          .innerJoin(users, eq(users.id, teamMembers.userId))
          .where(filter)
          .orderBy(asc(users.name), asc(users.id))
          .limit(query.limit)
          .offset(query.offset);
        const [total] = await tx
          .select({ total: count() })
          .from(teamMembers)
          .innerJoin(users, eq(users.id, teamMembers.userId))
          .where(filter);
        return paginated(rows, query, total?.total ?? 0);
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  async addMember(
    teamId: string,
    projectId: string,
    actor: string,
    userId: string,
  ) {
    await this.database.db.transaction(async (tx) => {
      const { project } = await this.requireWrite(tx, teamId, projectId, actor);
      this.requireCurrent(project);
      const member = await tx.$count(
        teamMembers,
        and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)),
      );
      if (!member)
        throw new BadRequestException('Choose a member of this team');
      await tx
        .insert(projectMembers)
        .values({ projectId, teamId, userId })
        .onConflictDoNothing();
    });
  }

  async removeMember(
    teamId: string,
    projectId: string,
    actor: string,
    userId: string,
  ) {
    await this.database.db.transaction(async (tx) => {
      const { project } = await this.requireWrite(tx, teamId, projectId, actor);
      this.requireCurrent(project);
      if (project.createdById === userId)
        throw new ConflictException('The project owner cannot be removed here');
      await tx
        .delete(projectMembers)
        .where(
          and(
            eq(projectMembers.projectId, projectId),
            eq(projectMembers.userId, userId),
          ),
        );
    });
  }

  private membershipQuery(db: Database | Transaction, actor: string) {
    return db
      .select({ id: projectMembers.id })
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, projects.id),
          eq(projectMembers.userId, actor),
        ),
      );
  }

  private async requireRead(
    db: Transaction,
    teamId: string,
    projectId: string,
    actor: string,
  ) {
    const role = await requireMembership(db, teamId, actor);
    const project = await this.findProject(
      db,
      teamId,
      projectId,
      role === 'ADMIN'
        ? undefined
        : or(
            eq(projects.createdById, actor),
            exists(this.membershipQuery(db, actor)),
          ),
    );
    return { project, role };
  }

  private async requireWrite(
    tx: Transaction,
    teamId: string,
    projectId: string,
    actor: string,
  ) {
    const role = await lockTeamForMember(tx, teamId, actor);
    const project = await this.findProject(tx, teamId, projectId);
    if (!canManage(project, role, actor)) {
      if (
        project.createdById !== actor &&
        !(await tx.$count(
          projectMembers,
          and(
            eq(projectMembers.projectId, projectId),
            eq(projectMembers.userId, actor),
          ),
        ))
      )
        throw new NotFoundException('Project not found');
      throw new ForbiddenException(
        'Only the project manager or a team admin can manage this project',
      );
    }
    return { project, role };
  }

  private async findProject(
    tx: Transaction,
    teamId: string,
    projectId: string,
    access?: ReturnType<typeof or>,
  ) {
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.teamId, teamId), eq(projects.id, projectId), access),
      );
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  private requireCurrent(project: Project): void {
    if (project.status === 'ARCHIVED')
      throw new ConflictException('Restore the project before editing it');
  }

  private taskCounts(tx: Transaction, ids: string[]): PromiseLike<TaskCount[]> {
    if (!ids.length) return Promise.resolve([]);
    return tx
      .select({
        projectId: tasks.projectId,
        status: tasks.status,
        total: count(),
      })
      .from(tasks)
      .where(inArray(tasks.projectId, ids))
      .groupBy(tasks.projectId, tasks.status);
  }
}
