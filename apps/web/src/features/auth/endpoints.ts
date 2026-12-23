// Empty in the same-origin Docker environment.
export const apiOrigin = process.env.NEXT_PUBLIC_TEAMFLOW_API || '';
export const accessCookieNames = apiOrigin
  ? ['__Secure-teamflow-access']
  : ['teamflow-access', '__Host-teamflow-access'];
export const renewalCookieNames = apiOrigin
  ? ['__Secure-teamflow-session']
  : ['teamflow-refresh', '__Host-teamflow-refresh'];

export function apiEndpoint(path: string): string {
  if (!path.startsWith('/api/')) throw new Error('Expected an API path');
  return apiOrigin + path;
}
