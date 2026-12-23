import { notFound } from 'next/navigation';
import { z } from 'zod';
import { resource, collection } from '../auth/queries';
import {
  invitationSchema,
  memberSchema,
  pageMeta,
  teamSchema,
} from './contracts';

export function pageNumber(value?: string | string[]): number {
  const page =
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : 1;
  return Math.min(Math.max(page, 1), 10_000);
}

export function teamsPage(page: number) {
  return collection(
    '/api/teams?page=' + String(page),
    z.object({
      success: z.literal(true),
      data: z.array(teamSchema),
      meta: pageMeta,
    }),
  );
}

export function teamDetail(teamId: string) {
  if (!z.uuid().safeParse(teamId).success) notFound();
  const path = '/teams/' + teamId;
  return resource('/api' + path, teamSchema);
}

export function membersPage(teamId: string, page: number) {
  return collection(
    '/api/teams/' + teamId + '/members?page=' + String(page),
    z.object({
      success: z.literal(true),
      data: z.array(memberSchema),
      meta: pageMeta,
    }),
  );
}

export function invitationsPage(teamId: string, page: number) {
  return collection(
    '/api/teams/' + teamId + '/invitations?page=' + String(page),
    z.object({
      success: z.literal(true),
      data: z.array(invitationSchema),
      meta: pageMeta,
    }),
  );
}
