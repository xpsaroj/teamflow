export const invitationKey = 'teamflow.pendingInvitation';
export const workspacePathHeader = 'x-teamflow-workspace-path';

const teamRoute =
  /^\/teams(?:\/[0-9a-f-]{36}(?:\/(?:members|settings|invitations|activity|projects(?:\/(?:new|[0-9a-f-]{36}(?:\/(?:members|settings|activity|board|tasks(?:\/(?:new|[0-9a-f-]{36}(?:\/edit)?))?))?))?))?)?$/;

export function accountPath(value?: string | string[]): string {
  if (typeof value !== 'string') return '/dashboard';
  if (
    [
      '/dashboard',
      '/calendar',
      '/profile',
      '/settings',
      '/invitations',
      '/notifications',
    ].includes(value) ||
    teamRoute.test(value)
  ) {
    return value;
  }
  return '/dashboard';
}

export function withDestination(path: string, destination: string): string {
  return destination === '/dashboard'
    ? path
    : path +
        (path.includes('?') ? '&' : '?') +
        'next=' +
        encodeURIComponent(destination);
}
