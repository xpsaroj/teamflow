import { and, eq, exists, or } from 'drizzle-orm';
import { projectMembers, projects, teamMembers } from '../../database/schema';
import type { Transaction } from '../teams/team-access';

export const workspaceSnapshot = {
  isolationLevel: 'repeatable read',
  accessMode: 'read only',
} as const;

export function visibleProjects(tx: Transaction, actor: string) {
  return tx
    .select({
      id: projects.id,
      teamId: projects.teamId,
      name: projects.name,
      status: projects.status,
      updatedAt: projects.updatedAt,
    })
    .from(teamMembers)
    .innerJoin(projects, eq(projects.teamId, teamMembers.teamId))
    .where(
      and(
        eq(teamMembers.userId, actor),
        or(
          eq(teamMembers.role, 'ADMIN'),
          eq(projects.createdById, actor),
          exists(
            tx
              .select({ id: projectMembers.id })
              .from(projectMembers)
              .where(
                and(
                  eq(projectMembers.projectId, projects.id),
                  eq(projectMembers.userId, actor),
                ),
              ),
          ),
        ),
      ),
    )
    .as('visible_projects');
}
