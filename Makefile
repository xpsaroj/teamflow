DEV := docker compose -p teamflow -f docker-compose.base.yml -f docker-compose.yml
TEST := docker compose -p teamflow-test -f docker-compose.base.yml -f docker-compose.test.yml
TOOL := $(DEV) run --rm --no-deps --build
FORMAT := $(TOOL) --workdir /project --volume "$(CURDIR):/project" web /workspace/node_modules/.bin/prettier

.PHONY: up down logs build test lint typecheck format format-check shell-web shell-server

up:
	$(DEV) up -d --build --wait

down:
	$(DEV) down

logs:
	$(DEV) logs --follow

build:
	$(DEV) build

test:
	@set -eu; trap 'status=$$?; if [ "$$status" -ne 0 ]; then $(TEST) logs --no-color; fi; $(TEST) down; exit "$$status"' EXIT; \
		$(TEST) up -d --build --wait; \
		$(TEST) --profile test run --rm --no-deps smoke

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
