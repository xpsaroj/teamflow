import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, exists, ilike, inArray, or, sql } from 'drizzle-orm';
import { paginated, PaginationDto } from '../../common/pagination';
import {
  commentMentions,
  comments,
  projectMembers,
  taskAssignees,
  users,
} from '../../database/schema';
import { recordActivity } from '../activity/activity-events';
import { notifyUsers } from '../notifications/notification-events';
import type { TaskParams } from '../tasks/tasks.dto';
import { TasksService } from '../tasks/tasks.service';
import type { Transaction } from '../teams/team-access';
import type {
  CommentInputDto,
  CommentPageDto,
  CommentParams,
  MentionSearchDto,
} from './comments.dto';

type Context = TaskParams & { actor: string };
type Mention = { id: string; name: string };

@Injectable()
export class CommentsService {
  constructor(private readonly tasks: TasksService) {}

  list(context: Context, query: CommentPageDto) {
    return this.tasks.readTask(context, async (tx, task) => {
      const filter = and(
        eq(comments.projectId, task.projectId),
        eq(comments.taskId, task.id),
      );
      const total = await tx.$count(comments, filter);
      const focus = query.focus;
      let selectedPage = Math.min(
        query.page,
        Math.max(1, Math.ceil(total / query.limit)),
      );
      if (focus) {
        const target = tx
          .select({ createdAt: comments.createdAt, id: comments.id })
          .from(comments)
          .where(and(filter, eq(comments.id, focus)));
        const predecessors = await tx.$count(
          comments,
          and(
            filter,
            sql`(${comments.createdAt}, ${comments.id}) < (${target})`,
          ),
        );
        selectedPage = Math.floor(predecessors / query.limit) + 1;
      }
      const page = Object.assign(new PaginationDto(), {
        page: selectedPage,
        limit: query.limit,
      });
      const rows = await tx
        .select({
          id: comments.id,
          authorId: comments.authorId,
          author: users.name,
          body: comments.body,
          createdAt: comments.createdAt,
          editedAt: comments.editedAt,
        })
        .from(comments)
        .leftJoin(users, eq(users.id, comments.authorId))
        .where(filter)
        .orderBy(asc(comments.createdAt), asc(comments.id))
        .limit(page.limit)
        .offset(page.offset);
      const ids = rows.map(({ id }) => id);
      const mentions = ids.length
        ? await tx
            .select({
              commentId: commentMentions.commentId,
              id: users.id,
              name: users.name,
            })
            .from(commentMentions)
            .innerJoin(users, eq(users.id, commentMentions.userId))
            .where(inArray(commentMentions.commentId, ids))
            .orderBy(asc(users.name), asc(users.id))
        : [];
      const byComment = new Map<string, Mention[]>();
      for (const { commentId, ...person } of mentions) {
        const group = byComment.get(commentId);
        if (group) group.push(person);
        else byComment.set(commentId, [person]);
      }
      return paginated(
        rows.map(({ authorId, ...row }) => ({
          ...row,
          canEdit: authorId === context.actor,
          mentions: byComment.get(row.id) ?? [],
        })),
        page,
        total,
      );
    });
  }

  mentions(context: Context, { search }: MentionSearchDto) {
    return this.tasks.readTask(context, async (tx, task) => {
      const term = search?.replace(/[\\%_]/g, '\\$&');
      return tx
        .select({ id: users.id, name: users.name, email: users.email })
        .from(projectMembers)
        .innerJoin(users, eq(users.id, projectMembers.userId))
        .where(
          and(
            eq(projectMembers.projectId, task.projectId),
            term
              ? or(
                  ilike(users.name, '%' + term + '%'),
                  ilike(users.email, '%' + term + '%'),
                )
              : undefined,
          ),
        )
        .orderBy(asc(users.name), asc(users.id))
        .limit(12);
    });
  }

  create(context: Context, { body }: CommentInputDto) {
    return this.tasks.writeTask(context, async (tx, task) => {
      const ids = await this.validMentions(tx, task.projectId, body);
      const [comment] = await tx
        .insert(comments)
        .values({
          taskId: task.id,
          projectId: task.projectId,
          authorId: context.actor,
          body,
          createdAt: sql`clock_timestamp()`,
        })
        .returning({ id: comments.id });
      if (!comment) throw new Error('Comment insert returned no row');
      await this.addMentions(tx, context, comment.id, ids, task.title);
      const recipients = await tx
        .select({ id: projectMembers.userId })
        .from(projectMembers)
        .where(
          and(
            eq(projectMembers.projectId, task.projectId),
            or(
              task.createdById
                ? eq(projectMembers.userId, task.createdById)
                : undefined,
              exists(
                tx
                  .select({ id: taskAssignees.id })
                  .from(taskAssignees)
                  .where(
                    and(
                      eq(taskAssignees.taskId, task.id),
                      eq(taskAssignees.userId, projectMembers.userId),
                    ),
                  ),
              ),
              exists(
                tx
                  .select({ id: comments.id })
                  .from(comments)
                  .where(
                    and(
                      eq(comments.taskId, task.id),
                      eq(comments.authorId, projectMembers.userId),
                    ),
                  ),
              ),
            ),
          ),
        );
      await notifyUsers(
        tx,
        {
          type: 'NEW_COMMENT',
          title: 'New comment on a task',
          body: task.title,
          resourceType: 'comment',
          resourceId: comment.id,
          dedupeKey: 'new-comment:' + comment.id,
        },
        recipients.map(({ id }) => id).filter((id) => !ids.includes(id)),
        context.actor,
      );
      await this.activity(tx, context, comment.id, 'COMMENT_CREATED');
      return comment;
    });
  }

  async update(
    context: CommentParams & { actor: string },
    { body }: CommentInputDto,
  ) {
    await this.tasks.writeTask(context, async (tx, task) => {
      const comment = await this.ownComment(tx, context);
      if (comment.body === body) return;
      const existing = await tx
        .select({ id: commentMentions.userId })
        .from(commentMentions)
        .where(eq(commentMentions.commentId, comment.id));
      const ids = await this.validMentions(
        tx,
        task.projectId,
        body,
        comment.body,
      );
      const before = new Set(existing.map(({ id }) => id));
      const removed = [...before].filter((id) => !ids.includes(id));
      await tx
        .update(comments)
        .set({ body, editedAt: new Date() })
        .where(eq(comments.id, comment.id));
      if (removed.length)
        await tx
          .delete(commentMentions)
          .where(
            and(
              eq(commentMentions.commentId, comment.id),
              inArray(commentMentions.userId, removed),
            ),
          );
      await this.addMentions(
        tx,
        context,
        comment.id,
        ids.filter((id) => !before.has(id)),
        task.title,
      );
      await this.activity(tx, context, comment.id, 'COMMENT_UPDATED');
    });
  }

  async remove(context: CommentParams & { actor: string }) {
    await this.tasks.writeTask(context, async (tx) => {
      const comment = await this.ownComment(tx, context);
      await tx.delete(comments).where(eq(comments.id, comment.id));
      await this.activity(tx, context, comment.id, 'COMMENT_DELETED');
    });
  }

  private async ownComment(
    tx: Transaction,
    context: CommentParams & { actor: string },
  ) {
    const [comment] = await tx
      .select()
      .from(comments)
      .where(
        and(
          eq(comments.projectId, context.projectId),
          eq(comments.taskId, context.taskId),
          eq(comments.id, context.commentId),
        ),
      );
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorId !== context.actor)
      throw new ForbiddenException('Only the author can change this comment');
    return comment;
  }

  private async validMentions(
    tx: Transaction,
    projectId: string,
    body: string,
    previous = '',
  ) {
    const ids = this.mentionIds(body);
    if (ids.length > 20)
      throw new BadRequestException(
        'Mention up to 20 project members per comment',
      );
    if (!ids.length) return [];
    const selected = await tx
      .select({ id: projectMembers.userId })
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, projectId),
          inArray(projectMembers.userId, ids),
        ),
      );
    const active = new Set(selected.map(({ id }) => id));
    const existing = new Set(this.mentionIds(previous));
    if (ids.some((id) => !active.has(id) && !existing.has(id)))
      throw new BadRequestException('Mention only members of this project');
    return [...active];
  }

  private mentionIds(body: string) {
    return [
      ...new Set(
        [
          ...body.matchAll(
            /@\[([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\]/gi,
          ),
        ]
          .map(([, id]) => id?.toLowerCase())
          .filter((id): id is string => id !== undefined),
      ),
    ];
  }

  private async addMentions(
    tx: Transaction,
    context: Context,
    commentId: string,
    ids: string[],
    title: string,
  ) {
    if (!ids.length) return;
    await tx.insert(commentMentions).values(
      ids.map((userId) => ({
        commentId,
        projectId: context.projectId,
        userId,
      })),
    );
    await notifyUsers(
      tx,
      {
        type: 'COMMENT_MENTION',
        title: 'You were mentioned in a comment',
        body: title,
        resourceType: 'comment',
        resourceId: commentId,
        dedupeKey: 'comment-mention:' + commentId,
      },
      ids,
      context.actor,
    );
  }

  private activity(
    tx: Transaction,
    context: Context,
    resourceId: string,
    action: string,
  ) {
    return recordActivity(tx, {
      teamId: context.teamId,
      projectId: context.projectId,
      actorId: context.actor,
      action,
      resourceType: 'comment',
      resourceId,
      metadata: { taskId: context.taskId },
    });
  }
}
