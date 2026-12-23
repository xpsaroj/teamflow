# TeamFlow

TeamFlow is a project and task manager for student teams. Invite classmates, share project boards, assign work, and follow deadlines from a personal dashboard and calendar. Task details include subtasks, checklists, attachments, discussion, mentions, and activity history.

## Architecture

- The Next.js App Router frontend uses React, Tailwind CSS, React Hook Form, Zod, TanStack Query, dnd-kit, Recharts, and date-fns. Production serves pages on Vercel. Public pages still use Server Components. The browser loads private data directly after checking the session. API reads, writes, uploads, downloads and Socket.IO connect directly to NestJS through Cloudflare Tunnel and Traefik. Local development uses the Next.js proxy.
- One NestJS application owns the API and authorization rules. A separate process from the same server image handles BullMQ jobs. Both applications use strict TypeScript.
- PostgreSQL holds accounts, team and project membership, tasks, upload metadata, notifications, and audit history. SeaweedFS stores profile pictures and task attachments in a private S3 bucket. Drizzle applies versioned SQL migrations. Redis supports the queues, credential rate limits, and per-user caches.
- Prometheus collects application and worker metrics. Development provisions four local Grafana dashboards. Production forwards metrics to Grafana Cloud. Mailpit captures verification, invitation and password reset messages locally.

See the [release checklist](docs/release.md) for verification, deployment, and recovery.

## Prerequisites

Docker Engine or Docker Desktop with Docker Compose 2.24.4 or later. The command examples use Make as a shortcut. Compose can run the same operations directly.

## Development

```sh
cp .env.example .env
make up
```

- Web app at http://localhost:3000
- Web health at http://localhost:3000/health
- [Swagger UI](http://localhost:4000/api/docs) and [OpenAPI JSON](http://localhost:4000/api/docs-json) on the development API
- API health at http://localhost:4000/api/health
- API database readiness at http://localhost:4000/api/health/ready
- [Mailpit inbox](http://localhost:8025) for all development email. Verification links, invitations and resets stay here, even for a Gmail recipient.
- API metrics at http://localhost:4000/api/metrics
- Prometheus at http://localhost:9090
- Grafana at http://localhost:3001

The API reference is read-only. Development and test servers expose it directly. The web proxy excludes it, and production disables it. See [API access and errors](docs/release.md#api-access-and-errors).

To [create an account](http://localhost:3000/register), enter your email, open the latest verification link in [Mailpit](http://localhost:8025), then choose your name and password. The link lasts 15 minutes. If you received a team invitation, open it directly to register with the invited address and decide whether to join.

The public site includes Home, About, Getting started, [project playbooks](http://localhost:3000/playbooks), and service status at `/status`. Playbooks provide copyable checklists for presentations, lab reports and campus events. Copying a checklist leaves your workspace unchanged. Returning to Home with an active session opens the dashboard. Open the web app to register or sign in. Create or manage teams at http://localhost:3000/teams. Open a team’s Projects tab to create projects, see progress, and manage members. Open a project’s Tasks tab to assign work, manage checklists, and attach files. Use the Board tab to move cards through the project workflow. Discuss a task on its detail page and open Notifications to review updates. The worker runs in a separate container from the API using the same backend image. It sends emails and generates upcoming deadline and overdue notifications. See [background jobs](docs/background-jobs.md) for configuration and delivery behavior.

Use the breadcrumb above the team tabs to return to All teams or the team overview. From a project, All projects returns to the current or archived list. Select a project card anywhere to open it.

Sign out ends the current browser session. In Settings, review browser details and last activity before ending a specific session or signing out everywhere. The device labels come from browser information and can be approximate. Confirmation dialogs focus Cancel first. Press Escape to dismiss a dialog before confirming.

On desktop, use **Collapse sidebar** beside the TeamFlow logo to make more room for your work. Hover over an icon or focus it with Tab to see its label. Use **Expand sidebar** at the edge of the sidebar to restore the labels. On narrow screens, **Menu** always opens the full navigation.

Choose Light, Dark, or System from the public header, the workspace sidebar, or Settings. TeamFlow remembers the sidebar width and theme in this browser and applies them on the first render.

Sign in to see the dashboard or open Calendar for task deadlines. Use the Status and Priority tabs on the dashboard to compare task counts. The dashboard and playbooks share Radix Tabs. Manrope and Fraunces are served locally with licenses in `apps/web/public/fonts`. See [dashboard and calendar](docs/planning.md) for date rules, visibility, and contribution metrics.

Project views and dashboards use Redis to cache frequently requested data. See [workspace caching](docs/caching.md) for expiration, access changes, and Redis outage behavior.

Prometheus collects API, Redis, and worker metrics. Grafana provisions four dashboards in the TeamFlow folder. See [operational monitoring](docs/monitoring.md) for credentials, ports, and metric definitions.

Development Compose uses its internal network for web-to-API requests. PostgreSQL, Redis and SeaweedFS use named volumes and have no published host ports. Web and API ports bind to loopback. Set `WEB_PORT` or `SERVER_PORT` in `.env` if either port is occupied. When changing the browser-facing web origin, update `WEB_URL` and `CORS_ORIGIN` as well.

The development containers watch source files through read-only bind mounts. Run `make up` again after changing dependency manifests or build configuration. It applies pending migrations before starting the application. To start without Make, run:

```sh
dev() {
  docker compose -p teamflow -f docker-compose.base.yml -f docker-compose.yml "$@"
}
dev build
dev up -d --wait postgres storage
dev run --rm --no-deps server pnpm db:migrate
dev up -d --no-build --wait
```

| Command                             | What it does                                                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `make up`                           | Builds the development images, applies migrations, and waits for health checks                                                          |
| `make down`                         | Stops the development stack and preserves volumes                                                                                       |
| `make logs`                         | Follows development container logs                                                                                                      |
| `make build`                        | Builds the development images                                                                                                           |
| `make db-generate NAME=description` | Generates a migration from the current Drizzle schema                                                                                   |
| `make migrate`                      | Applies pending migrations to the development database                                                                                  |
| `make seed`                         | Loads repeatable sample data into the migrated development database                                                                     |
| `make test`                         | Runs database, account, team, project, task, board, collaboration, real-time, and planning integration tests with isolated test storage |
| `make test-e2e`                     | Runs the same suite plus Playwright signup, invitation, project, task, board, discussion, real-time, and planning workflows in Docker   |
| `make test-split`                   | Runs isolated HTTPS tests with separate web and API hosts and the production Traefik rule. Also runs as part of `make test-e2e`.        |
| `make check-vercel-build`           | Runs the Next.js production build in Docker with the Vercel configuration and a test domain.                                            |
| `make audit`                        | Checks the locked production and development npm dependencies for known advisories                                                      |
| `make lint`                         | Runs ESLint in the development images                                                                                                   |
| `make typecheck`                    | Checks TypeScript in both development images                                                                                            |
| `make format-check`                 | Checks formatting inside Docker                                                                                                         |
| `make format`                       | Applies formatting inside Docker                                                                                                        |
| `make shell-web`                    | Opens a shell in the running web container                                                                                              |
| `make shell-server`                 | Opens a shell in the running API container                                                                                              |

## Database migrations and sample data

The TypeScript schema lives in `apps/server/src/database/schema`. Generate migrations with `make db-generate NAME=description`, review the SQL, and keep the SQL and generated metadata together. Use `make migrate` to apply pending migrations independently of application startup. The migration command serializes concurrent runs through a PostgreSQL advisory lock. Before upgrading through migration `0011`, stop the API and worker and follow the [upload backup and verification instructions](docs/storage.md#upgrade-an-existing-installation). This migration removes the old PostgreSQL file copies.

Run `make seed` after migrating. The seed creates two teams, three projects with boards, and task, checklist, comment, and notification examples. Re-running it inserts missing fixtures and preserves edits to existing rows. The sample accounts use the same development password, `Teamflow-Demo-2026!`.

| Account               | Team role                         |
| --------------------- | --------------------------------- |
| `sahana@example.test` | Campus Design Lab admin           |
| `aarav@example.test`  | Campus Design Lab project manager |
| `tashi@example.test`  | Campus Design Lab member          |
| `nima@example.test`   | Field Research Club admin         |

See the [database design](docs/database.md) for the ownership and membership relationships.

See [teams and invitations](docs/teams.md) for team permissions, invitation expiry, and email delivery. See [projects](docs/projects.md) for project access, progress, and archival. See [project tasks](docs/tasks.md) for task permissions, deadlines, and attachment limits. See [Kanban boards](docs/boards.md) for moving cards and managing columns. See [collaboration](docs/collaboration.md) for discussion, notification delivery, and activity permissions. See [real-time collaboration](docs/realtime.md) for connection security and production proxy configuration.

## Production containers

Use the [Vercel and Cloudflare deployment guide](docs/tunnel.md) for the full cutover and verification sequence. The production Compose stack runs the backend, worker, Redis and Prometheus. The web app deploys separately from `apps/web` on Vercel. Local development and tests still run entirely in Docker.

Clone the repository on the server and create a private `.env.production` using `.env.example` as a reference. Set `APP_DOMAIN=teamflow.mydomain.com.np` on both the server and Vercel. **Only APP_DOMAIN goes to Vercel.** Compose derives the allowed origin and the API hostname `api-teamflow.mydomain.com.np`. Check Cloudflare edge certificate coverage for the sibling API hostname before switching traffic.

Configure `DATABASE_URL` for the existing TeamFlow database on the shared PostgreSQL server and set `REDIS_PASSWORD` for TeamFlow's Redis. Percent-encode special characters in the database URL's password.

Generate independent signing credentials with Docker on first setup.

```sh
docker run --rm node:24-bookworm-slim node -e '
  const { randomBytes } = require("node:crypto");
  for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "PASSWORD_RESET_SECRET"])
    console.log(key + "=" + randomBytes(32).toString("hex"));
'
```

The external Docker networks `postgres-network` and `seaweedfs-network` must exist before deployment. Use the shared services' DNS names in `DATABASE_URL` and `OBJECT_STORAGE_ENDPOINT`. Set `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY` and `OBJECT_STORAGE_SECRET_KEY` for an existing private bucket. Back up PostgreSQL and the bucket together. Follow the [upload storage guide](docs/storage.md) when upgrading an existing installation.

Follow the [Grafana Cloud setup](docs/monitoring.md#production-with-grafana-cloud) to set `GRAFANA_CLOUD_METRICS_URL`, `GRAFANA_CLOUD_METRICS_ID` and `GRAFANA_CLOUD_TOKEN`. Production runs Prometheus on your server and uses Grafana Cloud for dashboards.

Set `SMTP_HOST`, `SMTP_PORT`, and `SMTP_FROM` for the email worker. Use `SMTP_TLS=starttls` on port 587 or `SMTP_TLS=tls` for an SMTP service that starts with TLS, commonly port 465. Set `SMTP_USER` and `SMTP_PASSWORD` together when the provider requires authentication.

**Upgrading an existing deployment** — Confirm SMTP delivery and the public `WEB_URL` before upgrading. Migration `0012` preserves accounts and adds email verification. Existing users need access to their inbox on their next password sign-in. See [the verification flow](docs/authentication.md#email-verification).

With Docker Compose and Make available, run the following from the repository root. For an upgrade, follow the [release checklist](docs/release.md#deploy-and-recover) before deploying.

```sh
make prod-up
make prod-ps
make prod-logs SERVICES="server worker"
```

| Command                   | What it does                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `make prod-up`            | Builds images, checks monitoring config, pauses the API and worker, applies migrations, and starts the stack. |
| `make prod-retire-web`    | Stops the previous Docker frontend after a successful Vercel cutover. Only for existing deployments.          |
| `make prod-check-metrics` | Validates the production Prometheus configuration locally with promtool.                                      |
| `make cloud-dashboards`   | Exports four dashboard JSON files for Grafana Cloud import.                                                   |
| `make prod-build`         | Builds the production images.                                                                                 |
| `make prod-migrate`       | Builds the images and applies migrations with the API and worker stopped.                                     |
| `make prod-start`         | Starts the stack with built images after a successful standalone migration.                                   |
| `make prod-ps`            | Shows production container status and health.                                                                 |
| `make prod-logs`          | Follows recent production logs. Use `SERVICES` to select services.                                            |
| `make prod-down`          | Stops and removes production containers and retains named data volumes.                                       |

The targets use `.env.production` and the `teamflow-prod` Compose project. Use `PROD_ENV_FILE` and `PROD_PROJECT` for a separate deployment. If migrations fail during an upgrade, the API and worker stay stopped. Follow the recovery steps in the release checklist before resuming.

After Traefik obtains the API certificate, publish the API tunnel route to `https://traefik:443`. Point the web hostname at Vercel. Check the public `/status` page, sign in, confirm real-time updates in two browsers and check invitation delivery through your SMTP provider.

See [authentication and sessions](docs/authentication.md) for cookie behavior, password reset delivery, and rate limits.

On Linux, Redis expects the Docker host to set `vm.overcommit_memory=1` for reliable background persistence. TeamFlow leaves this host setting under the operator's control.

## Repository layout

- `apps/web` contains the Next.js App Router frontend and Tailwind styles.
- `apps/server` contains the NestJS API, Drizzle schema and migrations, database tools, and integration tests.
- `infrastructure` contains monitoring, Grafana provisioning, and the Playwright image.
- `scripts` contains containerized API, integration, and browser tests.
- `docs` covers the data model, access rules, background jobs, monitoring, and release procedures.
- The repository root contains the pnpm workspace, shared TypeScript and formatting settings, and Compose files.

Build stages install dependencies from the pnpm lockfile. The Docker web build uses Next.js standalone output for testing. Vercel uses the standard Next.js build. The API and worker run as the unprivileged Node user.

<details>
<summary>Homepage artwork</summary>

[Student team photograph](apps/web/public/images/student-team.webp) was created with the built-in imagegen tool and optimized to WebP in Docker.

Prompt used

> Use case: photorealistic-natural. Asset: landscape website hero (3:2). A candid editorial photo of three diverse college-age student teammates working together around a light oak table in a bright, modern campus studio, genuinely engaged with one another, one showing an open notebook to the others, one open laptop and an understated sage-green notebook on the table. Shoot at seated eye level, medium-wide, keep their heads and hands safely away from the image edges. Natural window light, warm cream walls, fresh apple-green and sage details, charcoal and denim clothes, subtle natural grain. Sophisticated college editorial, authentic and lively, no poses for camera. No logos, text, watermarks, interface overlays or gradients.

</details>
