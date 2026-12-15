# TeamFlow

TeamFlow is a project and task manager for student teams. The first implementation step establishes the Docker environment and verifies that the web app can reach the API.

## Prerequisites

Docker Engine or Docker Desktop with Docker Compose v2. The command examples use Make as a shortcut. Compose can run the same operations directly.

## Development

```sh
cp .env.example .env
make up
```

- Web app at http://localhost:3000
- Web health at http://localhost:3000/health
- API health at http://localhost:4000/api/health

Compose uses its internal network for web-to-API requests. PostgreSQL and Redis have named volumes and no published host ports. Web and API ports bind to loopback. Set `WEB_PORT` or `SERVER_PORT` in `.env` if either port is occupied. When changing the browser-facing web origin, update `WEB_URL` and `CORS_ORIGIN` as well.

The development containers watch source files through read-only bind mounts. Run `make up` again after changing dependency manifests or build configuration. To start without Make, run:

```sh
docker compose -p teamflow -f docker-compose.base.yml -f docker-compose.yml up -d --build --wait
```

| Command             | What it does                                                                  |
| ------------------- | ----------------------------------------------------------------------------- |
| `make up`           | Builds and starts the development stack and waits for container health checks |
| `make down`         | Stops the development stack and preserves volumes                             |
| `make logs`         | Follows development container logs                                            |
| `make build`        | Builds the development images                                                 |
| `make test`         | Builds production targets and runs smoke tests in an isolated Compose project |
| `make lint`         | Runs ESLint in the development images                                         |
| `make typecheck`    | Checks TypeScript in both development images                                  |
| `make format-check` | Checks formatting inside Docker                                               |
| `make format`       | Applies formatting inside Docker                                              |
| `make shell-web`    | Opens a shell in the running web container                                    |
| `make shell-server` | Opens a shell in the running API container                                    |

## Production containers

Use a separate environment file with `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, and `CORS_ORIGIN` set. Choose a `WEB_PORT` distinct from the development port if both stacks run on the same machine.

```sh
docker compose --env-file .env.production -p teamflow-prod \
  -f docker-compose.base.yml -f docker-compose.prod.yml up -d --build --wait
```

Expose the web listener through a TLS-terminating reverse proxy. Set `CORS_ORIGIN` to the public HTTPS origin. Only the web port is published by the production configuration.

On Linux, Redis expects the Docker host to set `vm.overcommit_memory=1` for reliable background persistence. TeamFlow leaves this host setting under the operator's control.

## Repository layout

- `apps/web` contains the Next.js App Router frontend and Tailwind styles.
- `apps/server` contains the NestJS API and its health module.
- `scripts` contains containerized smoke tests.
- The repository root contains the pnpm workspace, shared TypeScript and formatting settings, and Compose files.

Build stages install dependencies from the pnpm lockfile. Production uses the Next.js standalone output and NestJS runtime dependencies. Both app processes run as the unprivileged Node user.
