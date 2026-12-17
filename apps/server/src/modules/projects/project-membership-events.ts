import { recordActivity } from '../activity/activity-events';
import { notifyUsers } from '../notifications/notification-events';
import type { Transaction } from '../teams/team-access';

export async function recordProjectMembership(
  tx: Transaction,
  project: { id: string; teamId: string; name: string },
  actorId: string,
  userId: string,
  added: boolean,
) {
  const event = await recordActivity(tx, {
    teamId: project.teamId,
    projectId: project.id,
    actorId,
    action: added ? 'PROJECT_MEMBER_ADDED' : 'PROJECT_MEMBER_REMOVED',
    resourceType: 'project',
    resourceId: project.id,
    metadata: { userId },
  });
  await notifyUsers(
    tx,
    {
      type: 'PROJECT_MEMBERSHIP_CHANGED',
      resourceType: 'project',
      resourceId: project.id,
      title: added
        ? 'You were added to a project'
        : 'You were removed from a project',
      body: added ? project.name : null,
      dedupeKey:
        (added ? 'project-member-added:' : 'project-member-removed:') + event,
    },
    [userId],
    actorId,
  );
}
