const teamRoute =
  /^\/teams(?:\/[0-9a-f-]{36}(?:\/(?:members|settings|invitations|projects(?:\/(?:new|[0-9a-f-]{36}(?:\/(?:members|settings|board|tasks(?:\/(?:new|[0-9a-f-]{36}(?:\/edit)?))?))?))?))?)?$/;

export function accountPath(value?: string | string[]): string {
  if (typeof value !== 'string') return '/profile';
  if (
    ['/profile', '/settings', '/invitations'].includes(value) ||
    teamRoute.test(value)
  ) {
    return value;
  }
  return '/profile';
}

export function withDestination(path: string, destination: string): string {
  return destination === '/profile'
    ? path
    : path +
        (path.includes('?') ? '&' : '?') +
        'next=' +
        encodeURIComponent(destination);
}
