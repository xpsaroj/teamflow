import { z } from 'zod';

export const emailField = z.email('Enter a valid email address').max(254);
export const nameField = z.string().trim().min(1, 'Enter your name').max(80);
export const currentPasswordField = z
  .string()
  .min(1, 'Enter your password')
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    'Use at most 72 UTF-8 bytes',
  );
export const newPasswordField = z
  .string()
  .min(15, 'Use at least 15 characters')
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    'Use at most 72 UTF-8 bytes',
  );

export const profileSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  avatarUrl: z
    .string()
    .regex(/^\/api\/auth\/avatar\?v=\d+$/)
    .nullable(),
});

export const sessionSchema = z.object({
  id: z.uuid(),
  userAgent: z.string().nullable(),
  lastActiveAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  current: z.boolean(),
});

export const sessionListSchema = z.array(sessionSchema);
export type Profile = z.infer<typeof profileSchema>;
export type Session = z.infer<typeof sessionSchema>;

const envelope = z.object({ success: z.literal(true), data: z.unknown() });

export function parseEnvelope<T extends z.ZodType>(
  value: unknown,
  schema: T,
): z.infer<T> {
  return schema.parse(envelope.parse(value).data);
}
