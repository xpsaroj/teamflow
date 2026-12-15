# TeamFlow

TeamFlow is a project and task manager for student teams. The Docker environment runs the Next.js frontend, NestJS API, PostgreSQL, and Redis. Drizzle manages the database schema and migrations.

## Prerequisites

Docker Engine or Docker Desktop with Docker Compose 2.24.4 or later. The command examples use Make as a shortcut. Compose can run the same operations directly.

## Development

```sh
cp .env.example .env
make up
```

- Web app at http://localhost:3000
- Web health at http://localhost:3000/health
- API health at http://localhost:4000/api/health
- API database readiness at http://localhost:4000/api/health/ready

Compose uses its internal network for web-to-API requests. PostgreSQL and Redis have named volumes and no published host ports. Web and API ports bind to loopback. Set `WEB_PORT` or `SERVER_PORT` in `.env` if either port is occupied. When changing the browser-facing web origin, update `WEB_URL` and `CORS_ORIGIN` as well.

The development containers watch source files through read-only bind mounts. Run `make up` again after changing dependency manifests or build configuration. It applies pending migrations before starting the application. To start without Make, run:

```sh
dev() {
  docker compose -p teamflow -f docker-compose.base.yml -f docker-compose.yml "$@"
}
dev build
dev up -d --wait postgres
dev run --rm --no-deps server pnpm db:migrate
dev up -d --no-build --wait
```

| Command                             | What it does                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| `make up`                           | Builds the development images, applies migrations, and waits for health checks |
| `make down`                         | Stops the development stack and preserves volumes                              |
| `make logs`                         | Follows development container logs                                             |
| `make build`                        | Builds the development images                                                  |
| `make db-generate NAME=description` | Generates a migration from the current Drizzle schema                          |
| `make migrate`                      | Applies pending migrations to the development database                         |
| `make seed`                         | Loads repeatable sample data into the migrated development database            |
| `make test`                         | Runs database integration and smoke tests with fresh, isolated test storage    |
| `make lint`                         | Runs ESLint in the development images                                          |
| `make typecheck`                    | Checks TypeScript in both development images                                   |
| `make format-check`                 | Checks formatting inside Docker                                                |
| `make format`                       | Applies formatting inside Docker                                               |
| `make shell-web`                    | Opens a shell in the running web container                                     |
| `make shell-server`                 | Opens a shell in the running API container                                     |

## Database migrations and sample data

The TypeScript schema lives in `apps/server/src/database/schema`. Generate migrations with `make db-generate NAME=description`, review the SQL, and keep the SQL and generated metadata together. Use `make migrate` to apply pending migrations independently of application startup. The migration command serializes concurrent runs through a PostgreSQL advisory lock.

Run `make seed` after migrating. The seed creates two teams, three projects with boards, and task, checklist, comment, and notification examples. Re-running it inserts missing fixtures and preserves edits to existing rows. The sample accounts use the same development password, `Teamflow-Demo-2026!`.

| Account               | Team role                         |
| --------------------- | --------------------------------- |
| `sahana@example.test` | Campus Design Lab admin           |
| `aarav@example.test`  | Campus Design Lab project manager |
| `tashi@example.test`  | Campus Design Lab member          |
| `nima@example.test`   | Field Research Club admin         |

See the [database design](docs/database.md) for the ownership and membership relationships.

## Production containers

Use a separate environment file with `POSTGRES_PASSWORD`, `DATABASE_URL`, `REDIS_PASSWORD`, and `CORS_ORIGIN` set. The production database URL must match the configured PostgreSQL user, password, and database. Percent-encode special characters in the URL's password. Choose a `WEB_PORT` distinct from the development port if both stacks run on the same machine.

```sh
prod() {
  docker compose --env-file .env.production -p teamflow-prod \
    -f docker-compose.base.yml -f docker-compose.prod.yml "$@"
}
prod build
prod up -d --wait postgres
prod run --rm --no-deps server node dist/database/migrate.js
prod up -d --no-build --wait
```

Expose the web listener through a TLS-terminating reverse proxy. Set `CORS_ORIGIN` to the public HTTPS origin. Only the web port is published by the production configuration.

On Linux, Redis expects the Docker host to set `vm.overcommit_memory=1` for reliable background persistence. TeamFlow leaves this host setting under the operator's control.

## Repository layout

- `apps/web` contains the Next.js App Router frontend and Tailwind styles.
- `apps/server` contains the NestJS API, Drizzle schema and migrations, database tools, and integration tests.
- `scripts` contains containerized smoke tests.
- The repository root contains the pnpm workspace, shared TypeScript and formatting settings, and Compose files.

Build stages install dependencies from the pnpm lockfile. Production uses the Next.js standalone output and NestJS runtime dependencies. Both app processes run as the unprivileged Node user.
