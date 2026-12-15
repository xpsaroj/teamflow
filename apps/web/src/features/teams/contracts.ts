import { z } from 'zod';

export const teamRole = z.enum(['ADMIN', 'PROJECT_MANAGER', 'TEAM_MEMBER']);
export const roleLabel = {
  ADMIN: 'Admin',
  PROJECT_MANAGER: 'Project manager',
  TEAM_MEMBER: 'Team member',
};

export const teamSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  createdAt: z.iso.datetime(),
  role: teamRole,
});
export const memberSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: teamRole,
  joinedAt: z.iso.datetime(),
});
export const invitationSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  role: teamRole,
  expiresAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  delivery: z.enum(['queued', 'sent', 'failed']),
});
export const pageMeta = z.object({
  page: z.number(),
  limit: z.number(),
  totalItems: z.number(),
  totalPages: z.number(),
  hasNextPage: z.boolean(),
  hasPreviousPage: z.boolean(),
});

export type Team = z.infer<typeof teamSchema>;
export type TeamRole = z.infer<typeof teamRole>;
export type TeamMember = z.infer<typeof memberSchema>;
export type Invitation = z.infer<typeof invitationSchema>;
export type PageMeta = z.infer<typeof pageMeta>;

export const teamInput = z.object({
  name: z.string().trim().min(1, 'Enter a team name').max(80),
  description: z.string().trim().max(500),
});

const dateFormatter = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}
