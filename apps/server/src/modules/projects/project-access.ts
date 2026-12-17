import { NotFoundException } from '@nestjs/common';
import { and, eq, exists, or } from 'drizzle-orm';
import { projectMembers, projects } from '../../database/schema';
import {
  requireMembership,
  type TeamRole,
  type Transaction,
} from '../teams/team-access';

export function canManageProject(
  project: { createdById: string | null },
  role: TeamRole,
  actor: string,
): boolean {
  return (
    role === 'ADMIN' ||
    (role === 'PROJECT_MANAGER' && project.createdById === actor)
  );
}

export function projectVisibility(
  tx: Transaction,
  role: TeamRole,
  actor: string,
) {
  if (role === 'ADMIN') return undefined;
  return or(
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
  );
}

export async function requireProjectAccess(
  tx: Transaction,
  teamId: string,
  projectId: string,
  actor: string,
  lockedRole?: TeamRole,
) {
  const role = lockedRole ?? (await requireMembership(tx, teamId, actor));
  const [project] = await tx
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.teamId, teamId),
        eq(projects.id, projectId),
        projectVisibility(tx, role, actor),
      ),
    );
  if (!project) throw new NotFoundException('Project not found');
  return { project, role };
}
