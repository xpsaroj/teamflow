export function databaseUrl(): string {
  const connectionString = process.env.DATABASE_URL;
  const url = URL.parse(connectionString ?? '');
  if (
    !url ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    url.pathname.length <= 1
  ) {
    throw new Error(
      'DATABASE_URL must identify a PostgreSQL host and database',
    );
  }

  return url.href;
}
