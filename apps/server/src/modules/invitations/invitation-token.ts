import { createHmac } from 'node:crypto';

export const invitationTokenPattern =
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[A-Za-z0-9_-]{43}$/;

export function invitationToken(id: string, key: string): string {
  const mac = createHmac('sha256', key)
    .update('teamflow:team-invitation:v1:')
    .update(id)
    .digest('base64url');
  return `${id}.${mac}`;
}
