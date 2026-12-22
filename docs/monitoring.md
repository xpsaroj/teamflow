# Operational monitoring

Prometheus scrapes the API and workers inside Docker. Development and tests use local Grafana. Production sends metrics over outbound HTTPS to Grafana Cloud. The API and worker metrics endpoints stay private.

## Local development

| Development endpoint                                | Purpose                      |
| --------------------------------------------------- | ---------------------------- |
| [API metrics](http://localhost:4000/api/metrics)    | Native Prometheus output     |
| [Prometheus targets](http://localhost:9090/targets) | API and worker scrape health |
| [Grafana](http://localhost:3001)                    | TeamFlow dashboards          |

Run `make up` and sign in to development Grafana with user `admin` and `GRAFANA_ADMIN_PASSWORD` from `.env`. The development default is `teamflow_dev`. Grafana stores the account in its persistent volume. Change the password through Grafana when rotating an existing account.

Grafana provisions a Prometheus data source and four dashboards in the **TeamFlow** folder. The application overview shows scrape health and API resource use. HTTP performance shows request rates, errors, in-flight requests, and response-time percentiles. Redis and cache shows connection health, allocated memory, and cache effectiveness. BullMQ workers shows processing attempts, failures, and duration. [Grafana provisioning](https://grafana.com/docs/grafana/latest/administration/provisioning/)

## Production with Grafana Cloud

1. In the [Grafana Cloud Portal](https://grafana.com/orgs), select your stack and open **Prometheus → Send Metrics**. Find the configuration for sending from an existing Prometheus server. Generate a stack-scoped access policy token with `metrics:write`. [Grafana remote write guide](https://grafana.com/docs/learning-paths/prom-remote-write/configure-prom-remote-write/)
2. Copy the generated `remote_write` URL, numeric `basic_auth.username` and token into the server's private `.env.production` file. Replace all three examples below. The numeric ID identifies the metrics instance. Keep the token out of Git, dashboard files and logs.

   ```dotenv
   GRAFANA_CLOUD_METRICS_URL=https://prometheus-REGION.grafana.net/api/prom/push
   GRAFANA_CLOUD_METRICS_ID=123456
   GRAFANA_CLOUD_TOKEN=REPLACE_WITH_METRICS_WRITE_TOKEN
   ```

3. Allow outbound TCP 443 to the metrics endpoint. Run `make prod-up` using the [production prerequisites](../README.md#production-containers). It runs `make prod-check-metrics` before pausing the API and worker. This validates the local configuration and secret presence. Compose mounts the token as a secret for Prometheus. The production services are web, server, worker, Redis and Prometheus.
4. After a few scrape intervals, open **Explore** in Grafana Cloud, select the stack's hosted Prometheus data source and query `up{job=~"teamflow-api|teamflow-worker"}`. Expect a value of `1` for the API and each worker. This verifies delivery. If samples are missing, inspect `make prod-logs SERVICES=prometheus` for authentication, endpoint or connectivity errors.
5. On the computer where you use the browser, run `make cloud-dashboards` from a checkout of the same release. Open **Dashboards → New → Import** in Grafana Cloud. Upload each JSON file in `infrastructure/grafana/dist/`, choose your hosted Prometheus data source when prompted, and import into a TeamFlow folder. The four files are `app.json`, `http.json`, `redis.json` and `bullmq.json`. The export runs locally without credentials. Repeat the export and import when dashboards change. [Dashboard imports](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/import-dashboards/)

For token rotation, create a replacement token and update `.env.production`, then run these commands with the default production project name. Check recent samples in Explore before revoking the old token.

```sh
make prod-check-metrics
docker compose --env-file .env.production -p teamflow-prod \
  -f docker-compose.base.yml -f docker-compose.prod.yml \
  up -d --wait --force-recreate --no-deps prometheus
```

## Metrics behavior

- Prometheus scrapes the NestJS API at `/api/metrics` and each BullMQ replica at `/metrics` on port 4001 through Docker DNS. Scrapes run every 15 seconds. Sample retention is seven days, subject to a 1 GB limit on stored blocks. [Prometheus configuration](https://prometheus.io/docs/prometheus/latest/configuration/configuration/)
- HTTP metrics use Express route templates and bounded method/status labels. They omit URLs, query strings, user and resource identifiers, and payloads. Requests closed before completion are counted with status 499.
- The Redis health and memory gauges represent a live Redis `INFO memory` sample from the API. A failed sample yields status 0 and unavailable memory. Cache read failures count as a miss and an error when falling back to PostgreSQL. Hit ratio uses hits and misses.
- BullMQ counters and histograms record processing attempts, including retries. The failure panel counts failed attempts. Worker logs provide terminal-failure details without job payloads.
- Local Grafana and Prometheus use named data volumes. `make down` preserves local dashboard account data and Prometheus samples. Production Prometheus also keeps a named data volume. The Docker integration test checks scrape discovery, real metrics, browser-facing isolation of the metrics route, Grafana provisioning, and panel queries.
