// Empty in the same-origin Docker environment.
export const apiOrigin = process.env.NEXT_PUBLIC_TEAMFLOW_API || '';
export function apiEndpoint(path: string): string {
  if (!path.startsWith('/api/')) throw new Error('Expected an API path');
  return apiOrigin + path;
}
