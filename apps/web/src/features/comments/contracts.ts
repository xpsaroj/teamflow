import { z } from 'zod';
import { pageMeta } from '../teams/contracts';

export const mentionPersonSchema = z.object({ id: z.uuid(), name: z.string() });
export const mentionCandidateSchema = mentionPersonSchema.extend({
  email: z.email(),
});
const commentSchema = z.object({
  id: z.uuid(),
  author: z.string().nullable(),
  body: z.string(),
  createdAt: z.iso.datetime(),
  editedAt: z.iso.datetime().nullable(),
  canEdit: z.boolean(),
  mentions: z.array(mentionPersonSchema),
});
export const commentPageSchema = z.object({
  success: z.literal(true),
  data: z.array(commentSchema),
  meta: pageMeta,
});
export type Comment = z.infer<typeof commentSchema>;
export type CommentPage = z.infer<typeof commentPageSchema>;
export type MentionCandidate = z.infer<typeof mentionCandidateSchema>;

export function mentionTokens() {
  return /@\[([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\]/gi;
}
