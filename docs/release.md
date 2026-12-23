# TeamFlow release checklist

## Rehearse locally

Run from the repository root with Docker Compose and Make. All application commands below run inside containers.

```sh
make up
make lint typecheck format-check audit
make check-vercel-build
make test-e2e
```

`make up` builds the development images and applies pending migrations. Use `make seed` only for local examples. `make test-e2e` builds the production app targets and runs the API under the test configuration. It creates a separate Compose project with temporary data, checks concurrent migrations, runs the seed twice, starts two workers and captures email with Mailpit. The test stack shuts down on exit. Keep the development and production project names distinct from `teamflow-test`.

- Check the API contract and signed-out access across all documented workspace routes. Exercise role changes, project removal, cross-project assignments, invitation expiry, refresh reuse, rate limits and session revocation.
- Follow the two-student browser workflow in `scripts/teams.e2e.mjs`. It covers registration, invitation delivery, project membership, assignment, a persisted board move, a mention and inbox link, the dashboard, calendar, dark mode and signing back in.
- Check real-time room permissions, cache invalidation, retry behavior and deduplication across workers. The deadline retry test intentionally causes one failed write. Confirm that its retry succeeds.
- Confirm Prometheus can scrape the API and both workers and Grafana loads its data source and dashboards. See [monitoring](monitoring.md).
- Review the dependency audit separately from your registry's image scan. The audit checks the locked npm packages against known advisories.

## API access and errors

Open the [local reference](http://localhost:4000/api/docs) to inspect request bodies, filters, route parameters and response formats. The [OpenAPI document](http://localhost:4000/api/docs-json) uses cookie authentication. For browser requests use the web origin and include `X-Teamflow-CSRF: 1` on writes. The API verifies the exact origin. See [sessions](authentication.md) and [project permissions](projects.md).

Successful JSON responses include `success` and `data`. Paged lists include `meta`. File downloads and Prometheus use their native content types. NestJS HTTP errors include `success: false`, `statusCode`, a message string or validation message array, and an optional machine-readable code. For example, the session guard returns HTTP 401 with this body.

```json
{
  "success": false,
  "statusCode": 401,
  "code": "SESSION_REQUIRED",
  "message": "Your session has expired"
}
```

When the API sees a refresh cookie, it returns the same status with `SESSION_RENEWABLE`. Verify the [two-host deployment](tunnel.md) with `make test-split`, including browser-only profile reads, cookie isolation and cross-tab logout.

## Query review

Use an isolated, migrated database with representative project sizes. Run `EXPLAIN (ANALYZE, BUFFERS)` on read queries and inspect actual row counts, sort work and buffer reads. PostgreSQL may choose sequential scans on small tables.

| Read               | What to check                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| Board order        | Filtering by project and status and ordering by position and ID can use `tasks_board_order_idx`. |
| Upcoming deadlines | A project and due date range can use `tasks_project_due_idx`.                                    |
| Dashboard          | Aggregates respect project visibility. A membership change invalidates affected cached reads.    |
| Calendar           | Check a full month including adjacent weeks. Use the paginated agenda for dates with many tasks. |
| Attachments        | Listing a task reads file metadata. Downloading bytes requires a separate authorized request.    |

These checks establish query shape. Measure latency and worker throughput under the intended deployment workload before setting capacity targets.

## Deploy and recover

1. Use a separate environment file, project name and volumes. Follow the [production instructions](../README.md#production-containers). Keep credentials out of Git and logs. Preserve the previous image references and database migration history.
2. Before upgrading, take a PostgreSQL backup and verify it can be restored into an empty isolated database. Back up the object storage bucket at the same point in time and retain a recovery plan for persistent Redis queue data. Follow the [upload migration guide](storage.md) for installations with legacy PostgreSQL uploads. Database backups contain private team data.
3. Follow the [split-host deployment and cutover](tunnel.md) for the web app, API and certificates. Run `make prod-up` to apply migrations and start the new application. Check `make prod-ps` and `make prod-logs SERVICES="server worker prometheus"`. Look for database, queue, SMTP or remote write errors. [Verify API and worker metrics in Grafana Cloud](monitoring.md#production-with-grafana-cloud). Check available Redis host memory and review any memory overcommit warning with the host operator.
4. Verify the [Cloudflare Tunnel route and Traefik certificate](tunnel.md) and [WebSocket upgrades](realtime.md) at `/realtime/socket`. Confirm the public status page and an authenticated dashboard load. Verify [cookie scopes](authentication.md#split-host-cookies) and check that neither public host exposes API documentation or metrics.
5. Confirm sender identity, TLS and delivery with an approved test mailbox on your SMTP provider. Local Mailpit tests only establish that TeamFlow generates and submits messages to the capture service.
6. If an upgrade fails, pause writers and workers. Roll back to the previous images only if they support the installed schema. Otherwise restore and validate the backup on a separate database, reconcile pending jobs, then switch traffic back after health and session checks. Preserve the failed database for investigation.
