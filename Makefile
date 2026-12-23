DEV := docker compose -p teamflow -f docker-compose.base.yml -f docker-compose.yml
TEST := docker compose -p teamflow-test -f docker-compose.base.yml -f docker-compose.test.yml
SPLIT := docker compose -p teamflow-split -f docker-compose.base.yml -f docker-compose.test.yml -f docker-compose.split.yml
PROD_ENV_FILE ?= .env.production
PROD_PROJECT ?= teamflow-prod
PROD := docker compose --env-file "$(PROD_ENV_FILE)" -p "$(PROD_PROJECT)" -f docker-compose.base.yml -f docker-compose.prod.yml
TOOL := $(DEV) run --rm --no-deps --build
FORMAT := $(TOOL) --workdir /project --volume "$(CURDIR):/project" web /workspace/node_modules/.bin/prettier

.PHONY: up down logs build db-generate migrate seed test test-e2e audit lint typecheck format format-check shell-web shell-server
.PHONY: test-split check-vercel-build prod-retire-web prod-up prod-down prod-build prod-migrate prod-start prod-ps prod-logs prod-check-metrics cloud-dashboards

up: build
	$(DEV) up -d --wait postgres storage
	$(DEV) run --rm --no-deps server pnpm db:migrate
	$(DEV) up -d --no-build --wait

down:
	$(DEV) down

logs:
	$(DEV) logs --follow

build:
	$(DEV) build

db-generate:
	$(TOOL) --volume "$(CURDIR)/apps/server/drizzle:/workspace/apps/server/drizzle" server pnpm db:generate $(if $(NAME),--name "$(NAME)")

migrate:
	$(DEV) up -d --wait postgres storage
	$(TOOL) server pnpm db:migrate

seed:
	$(DEV) up -d --wait postgres
	$(TOOL) server pnpm db:seed

test:
	@set -eu; trap 'status=$$?; if [ "$$status" -ne 0 ]; then $(TEST) logs --no-color; fi; $(TEST) down; exit "$$status"' EXIT; \
		$(TEST) --profile test build server web database-test storage; \
		$(TEST) up -d --wait postgres redis storage; \
		$(TEST) run --rm --no-deps server sh -ec 'node dist/database/migrate.js & first=$$!; node dist/database/migrate.js; wait "$$first"'; \
		$(TEST) --profile test run --rm --no-deps database-test; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:storage; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:auth-unit; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:invitations; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:projects; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:cache; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:tasks; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:boards; \
		$(TEST) up -d --no-build --wait --scale worker=2; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:jobs; \
		$(TEST) --profile test run --rm --no-deps database-test pnpm test:realtime; \
		$(TEST) --profile test run --rm --no-deps smoke; \
		if [ "$(RUN_BROWSER)" = 1 ]; then $(TEST) --profile browser run --build --rm --no-deps browser; fi

test-e2e: RUN_BROWSER := 1
test-e2e: test
	$(MAKE) test-split

check-vercel-build:
	$(TOOL) -e VERCEL=1 -e NODE_ENV=production -e APP_DOMAIN=teamflow.example.test web pnpm build

test-split:
	@set -eu; trap 'status=$$?; if [ "$$status" -ne 0 ]; then $(SPLIT) logs --no-color --tail 40 server edge web; fi; $(SPLIT) down; exit "$$status"' EXIT; \
		JWT_ACCESS_SECRET=test JWT_REFRESH_SECRET=test PASSWORD_RESET_SECRET=test \
		APP_DOMAIN=teamflow.example.test GRAFANA_CLOUD_METRICS_URL=https://example.test GRAFANA_CLOUD_METRICS_ID=test GRAFANA_CLOUD_TOKEN=test \
			docker compose -p teamflow-route-check --env-file .env.example -f docker-compose.base.yml -f docker-compose.prod.yml config --format json | \
			$(SPLIT) run --rm -T --no-deps setup; \
		$(SPLIT) --profile test --profile browser build server web database-test storage browser; \
		$(SPLIT) up -d --wait postgres redis storage; \
		$(SPLIT) run --rm --no-deps server node dist/database/migrate.js; \
		$(SPLIT) --profile test run --rm --no-deps database-test pnpm db:seed; \
		$(SPLIT) up -d --no-build --wait web worker edge; \
		$(SPLIT) --profile browser run --rm --no-deps browser

audit:
	$(TOOL) server pnpm --dir /workspace audit

lint:
	$(TOOL) web pnpm lint
	$(TOOL) server pnpm lint

typecheck:
	$(TOOL) web pnpm typecheck
	$(TOOL) server pnpm typecheck

format:
	$(FORMAT) --write .

format-check:
	$(FORMAT) --check .

shell-web:
	$(DEV) exec web sh

shell-server:
	$(DEV) exec server sh

# One-time cutover only. Scope the stop to the former web container.
prod-retire-web:
	docker compose --env-file "$(PROD_ENV_FILE)" -p "$(PROD_PROJECT)" -f docker-compose.base.yml stop web

prod-up: prod-migrate
	$(PROD) up -d --no-build --wait

prod-build:
	$(PROD) build

prod-check-metrics:
	$(PROD) run --rm --no-deps prometheus check

prod-migrate: prod-build prod-check-metrics
	$(PROD) stop worker server
	$(PROD) run --rm --no-deps server node dist/database/migrate.js

prod-start:
	$(PROD) up -d --no-build --wait

prod-ps:
	$(PROD) ps

prod-logs:
	$(PROD) logs --tail=100 --follow $(SERVICES)

prod-down:
	$(PROD) down

cloud-dashboards:
	docker run --rm --network none --user "$$(id -u):$$(id -g)" \
		--volume "$(CURDIR)/infrastructure/grafana:/grafana" \
		--workdir /grafana node:24-bookworm-slim node export-cloud.mjs
