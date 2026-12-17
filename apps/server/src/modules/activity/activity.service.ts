import { Injectable } from '@nestjs/common';
import { and, desc, eq, isNull, type SQL } from 'drizzle-orm';
import { paginated, type PaginationDto } from '../../common/pagination';
import { DatabaseService } from '../../database/database.service';
import { activities, users } from '../../database/schema';
import { requireProjectAccess } from '../projects/project-access';
import {
  requireAdmin,
  requireMembership,
  type Transaction,
} from '../teams/team-access';

const snapshot = {
  isolationLevel: 'repeatable read',
  accessMode: 'read only',
} as const;
export async function activityPage(
  tx: Transaction,
  query: PaginationDto,
  filter: SQL | undefined,
) {
  const rows = await tx
    .select({
      id: activities.id,
      action: activities.action,
      actor: users.name,
      metadata: activities.metadata,
      resourceType: activities.resourceType,
      resourceId: activities.resourceId,
      createdAt: activities.createdAt,
    })
    .from(activities)
    .leftJoin(users, eq(activities.actorId, users.id))
    .where(filter)
    .orderBy(desc(activities.createdAt), desc(activities.id))
    .limit(query.limit)
    .offset(query.offset);
  return paginated(rows, query, await tx.$count(activities, filter));
}

@Injectable()
export class ActivityService {
  constructor(private readonly database: DatabaseService) {}
  team(teamId: string, actor: string, query: PaginationDto) {
    return this.database.db.transaction(async (tx) => {
      requireAdmin(await requireMembership(tx, teamId, actor));
      return activityPage(
        tx,
        query,
        and(eq(activities.teamId, teamId), isNull(activities.projectId)),
      );
    }, snapshot);
  }
  project(
    teamId: string,
    projectId: string,
    actor: string,
    query: PaginationDto,
  ) {
    return this.database.db.transaction(async (tx) => {
      await requireProjectAccess(tx, teamId, projectId, actor);
      return activityPage(
        tx,
        query,
        and(eq(activities.teamId, teamId), eq(activities.projectId, projectId)),
      );
    }, snapshot);
  }
}
