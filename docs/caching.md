# Workspace caching

TeamFlow stores project details, project lists, and dashboard data in Redis. PostgreSQL remains the source for permissions and project data. The API uses cache-aside reads, which load PostgreSQL data on a cache miss and store the result in Redis with an expiration.

| Read           | Expiration | Cache scope                                                                                   |
| -------------- | ---------- | --------------------------------------------------------------------------------------------- |
| Project detail | 60 seconds | Team, project, signed-in user, team role, and team revision                                   |
| Project list   | 60 seconds | Team, signed-in user, team role, current or archived view, page, page size, and team revision |
| Dashboard      | 30 seconds | Signed-in user, UTC date, team membership and revisions, and the display-name revision        |

The list cache covers the first five pages with up to 25 results per page. Larger queries read PostgreSQL directly. Entries above 128 KiB stay uncached. Calendar, comments, authentication, and membership lookups read their authoritative stores.

Migration `0008_cache_revisions.sql` initializes revisions for existing teams. PostgreSQL triggers change a team's revision once per transaction when edits affect projects, tasks, assignments, activity, or access. A display-name change invalidates dashboards because historical activity can reference people who have left a team. The API reads revisions and protected data from the same database snapshot. Concurrent reads can finish writing a previous revision to Redis, and newer requests use the current revision immediately. Old entries expire automatically. [PostgreSQL transaction ID functions](https://www.postgresql.org/docs/16/functions-info.html#FUNCTIONS-PG-SNAPSHOT)

The cache uses a separate ioredis connection with a 150 ms command timeout. Reads fall back to PostgreSQL when Redis is offline or a cache command fails. Authentication and queue processing keep their existing Redis requirements. Keep Redis on the internal network because cached entries contain project data. [ioredis connection options](https://redis.github.io/ioredis/interfaces/CommonRedisOptions.html)

Run the automated suite with `make test`. The Redis tests cover cache hits, expiration, recovery after a timeout, transaction rollback, access revocation, and cache isolation across users and project list filters.
