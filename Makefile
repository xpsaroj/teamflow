DEV := docker compose -p teamflow -f docker-compose.base.yml -f docker-compose.yml
TEST := docker compose -p teamflow-test -f docker-compose.base.yml -f docker-compose.test.yml
PROD_ENV_FILE ?= .env.production
PROD_PROJECT ?= teamflow-prod
PROD := docker compose --env-file "$(PROD_ENV_FILE)" -p "$(PROD_PROJECT)" -f docker-compose.base.yml -f docker-compose.prod.yml
TOOL := $(DEV) run --rm --no-deps --build
FORMAT := $(TOOL) --workdir /project --volume "$(CURDIR):/project" web /workspace/node_modules/.bin/prettier

.PHONY: up down logs build db-generate migrate seed test test-e2e audit lint typecheck format format-check shell-web shell-server
.PHONY: prod-up prod-down prod-build prod-migrate prod-start prod-ps prod-logs prod-check-metrics cloud-dashboards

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
