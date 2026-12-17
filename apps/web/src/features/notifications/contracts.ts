import { z } from 'zod';
import { pageMeta } from '../teams/contracts';

const type = z.enum([
  'TASK_ASSIGNED',
  'TASK_REASSIGNED',
  'TASK_STATUS_CHANGED',
  'NEW_COMMENT',
  'COMMENT_MENTION',
  'UPCOMING_DEADLINE',
  'OVERDUE_TASK',
  'TEAM_INVITATION',
  'PROJECT_MEMBERSHIP_CHANGED',
]);
const item = z.object({
  id: z.uuid(),
  type,
  title: z.string(),
  body: z.string().nullable(),
  href: z
    .string()
    .regex(
      /^\/(?:invitations$|teams\/[a-f\d-]+\/projects\/[a-f\d-]+(?:\/tasks\/[a-f\d-]+(?:\?comment=[a-f\d-]+#comment-[a-f\d-]+)?)?$)/i,
    )
    .nullable(),
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
});
export const unreadCountSchema = z.object({
  count: z.number().int().nonnegative(),
});
export const inboxSchema = z.object({
  success: z.literal(true),
  data: z.array(item),
  meta: pageMeta,
  unreadCount: z.number().int().nonnegative(),
});
export type InboxItem = z.infer<typeof item>;
export const notificationReadEvent = 'teamflow:notifications-read';
