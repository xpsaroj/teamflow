import { Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { paginated, PaginationDto } from '../../common/pagination';
import { DatabaseService } from '../../database/database.service';
import {
  comments,
  notifications,
  projectMembers,
  projects,
  tasks,
  teamInvitations,
  teamMembers,
  users,
} from '../../database/schema';
import type { InboxQueryDto } from './notifications.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly database: DatabaseService) {}

  list(recipientId: string, query: InboxQueryDto) {
    return this.database.db.transaction(
      async (tx) => {
        const owned = eq(notifications.recipientId, recipientId);
        const unread = and(owned, isNull(notifications.readAt));
        const filter = query.view === 'unread' ? unread : owned;
        const unreadCount = await tx.$count(notifications, unread);
        const total =
          query.view === 'unread'
            ? unreadCount
            : await tx.$count(notifications, filter);
        const page = Object.assign(new PaginationDto(), {
          page: Math.min(
            query.page,
            Math.max(1, Math.ceil(total / query.limit)),
          ),
          limit: query.limit,
        });
        const rows = await tx
          .select({
            id: notifications.id,
            type: notifications.type,
            title: notifications.title,
            body: notifications.body,
            createdAt: notifications.createdAt,
            readAt: notifications.readAt,
            dedupeKey: notifications.dedupeKey,
            resourceType: notifications.resourceType,
            teamId: projects.teamId,
            projectId: projects.id,
            taskId: tasks.id,
            commentId: comments.id,
            teamRole: teamMembers.role,
            projectMember: projectMembers.userId,
            ownerId: projects.createdById,
            invitationId: teamInvitations.id,
          })
          .from(notifications)
          .leftJoin(
            comments,
            and(
              eq(notifications.resourceType, 'comment'),
              eq(comments.id, notifications.resourceId),
            ),
          )
          .leftJoin(
            tasks,
            or(
              eq(tasks.id, comments.taskId),
              and(
                eq(notifications.resourceType, 'task'),
                eq(tasks.id, notifications.resourceId),
              ),
            ),
          )
          .leftJoin(
            projects,
            or(
              eq(projects.id, tasks.projectId),
              and(
                eq(notifications.resourceType, 'project'),
                eq(projects.id, notifications.resourceId),
              ),
            ),
          )
          .leftJoin(
            teamMembers,
            and(
              eq(teamMembers.teamId, projects.teamId),
              eq(teamMembers.userId, recipientId),
            ),
          )
          .leftJoin(
            projectMembers,
            and(
              eq(projectMembers.projectId, projects.id),
              eq(projectMembers.userId, recipientId),
            ),
          )
          .innerJoin(users, eq(users.id, notifications.recipientId))
          .leftJoin(
            teamInvitations,
            and(
              eq(notifications.resourceType, 'invitation'),
              eq(teamInvitations.id, notifications.resourceId),
              eq(teamInvitations.email, users.email),
              eq(teamInvitations.status, 'PENDING'),
              sql`${teamInvitations.expiresAt} > now()`,
            ),
          )
          .where(filter)
          .orderBy(desc(notifications.createdAt), desc(notifications.id))
          .limit(page.limit)
          .offset(page.offset);
        const data = rows.map((entry) => {
          const visible =
            entry.teamRole &&
            (entry.teamRole === 'ADMIN' ||
              entry.projectMember ||
              entry.ownerId === recipientId);
          let href: string | null = null;
          if (visible && entry.teamId && entry.projectId) {
            href = '/teams/' + entry.teamId + '/projects/' + entry.projectId;
            if (entry.taskId) href += '/tasks/' + entry.taskId;
            if (entry.commentId)
              href +=
                '?comment=' + entry.commentId + '#comment-' + entry.commentId;
          }
          if (entry.invitationId) href = '/invitations';
          const generic =
            entry.type === 'TEAM_INVITATION' ||
            entry.dedupeKey.startsWith('project-member-removed:');
          return {
            id: entry.id,
            type: entry.type,
            createdAt: entry.createdAt,
            readAt: entry.readAt,
            href,
            title:
              href || generic
                ? entry.title
                : 'This update is no longer available',
            body: visible ? entry.body : null,
          };
        });
        return { ...paginated(data, page, total), unreadCount };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  unreadCount(recipientId: string) {
    return this.database.db.$count(
      notifications,
      and(
        eq(notifications.recipientId, recipientId),
        isNull(notifications.readAt),
      ),
    );
  }

  async markRead(recipientId: string, id: string) {
    const [entry] = await this.database.db
      .update(notifications)
      .set({
        readAt: sql`coalesce(${notifications.readAt}, clock_timestamp())`,
      })
      .where(
        and(
          eq(notifications.recipientId, recipientId),
          eq(notifications.id, id),
        ),
      )
      .returning({ id: notifications.id });
    if (!entry) throw new NotFoundException('Notification not found');
  }

  async markAllRead(recipientId: string) {
    await this.database.db
      .update(notifications)
      .set({ readAt: sql`clock_timestamp()` })
      .where(
        and(
          eq(notifications.recipientId, recipientId),
          isNull(notifications.readAt),
        ),
      );
  }
}
