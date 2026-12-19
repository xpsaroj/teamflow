import { cache } from 'react';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import {
  protectedRequest,
  protectedResponse,
  requestedWorkspacePath,
} from '../auth/server-session';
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
  return protectedResponse(
    '/api/teams?page=' + String(page),
    z.object({
      success: z.literal(true),
      data: z.array(teamSchema),
      meta: pageMeta,
    }),
    '/teams',
  );
}

export const teamDetail = cache(async (teamId: string) => {
  if (!z.uuid().safeParse(teamId).success) notFound();
  const path = '/teams/' + teamId;
  return protectedRequest(
    '/api' + path,
    teamSchema,
    await requestedWorkspacePath(path),
  );
});

export function membersPage(teamId: string, page: number) {
  return protectedResponse(
    '/api/teams/' + teamId + '/members?page=' + String(page),
    z.object({
      success: z.literal(true),
      data: z.array(memberSchema),
      meta: pageMeta,
    }),
    '/teams/' + teamId + '/members',
  );
}

export function invitationsPage(teamId: string, page: number) {
  return protectedResponse(
    '/api/teams/' + teamId + '/invitations?page=' + String(page),
    z.object({
      success: z.literal(true),
      data: z.array(invitationSchema),
      meta: pageMeta,
    }),
    '/teams/' + teamId + '/invitations',
  );
}
