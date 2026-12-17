# Operational monitoring

Docker Compose starts Prometheus and Grafana with TeamFlow. The development listeners bind to loopback. The production configuration leaves both services on the Compose network. Keep the production management interfaces on a private network or behind an authenticated administrative proxy. The Next.js API gateway does not forward the backend metrics endpoint.

| Development endpoint                                | Purpose                      |
| --------------------------------------------------- | ---------------------------- |
| [API metrics](http://localhost:4000/api/metrics)    | Native Prometheus output     |
| [Prometheus targets](http://localhost:9090/targets) | API and worker scrape health |
| [Grafana](http://localhost:3001)                    | TeamFlow dashboards          |

Sign in to development Grafana with user `admin` and `GRAFANA_ADMIN_PASSWORD` from `.env`. The development default is `teamflow_dev`. Set a unique password in the production environment file before first launch. Grafana stores the account in its persistent volume. Change the password through Grafana when rotating an existing account.

Grafana provisions a Prometheus data source and four dashboards in the **TeamFlow** folder. The application overview shows scrape health and API resource use. HTTP performance shows request rates, errors, in-flight requests, and response-time percentiles. Redis and cache shows connection health, allocated memory, and cache effectiveness. BullMQ workers shows processing attempts, failures, and duration. [Grafana provisioning](https://grafana.com/docs/grafana/latest/administration/provisioning/)

## Metrics behavior

- Prometheus scrapes the NestJS API at `/api/metrics` and each BullMQ replica at `/metrics` on port 4001 through Docker DNS. Scrapes run every 15 seconds. Sample retention is seven days, subject to a 1 GB limit on stored blocks. [Prometheus configuration](https://prometheus.io/docs/prometheus/latest/configuration/configuration/)
- HTTP metrics use Express route templates and bounded method/status labels. They omit URLs, query strings, user and resource identifiers, and payloads. Requests closed before completion are counted with status 499.
- The Redis health and memory gauges represent a live Redis `INFO memory` sample from the API. A failed sample yields status 0 and unavailable memory. Cache read failures count as a miss and an error when falling back to PostgreSQL. Hit ratio uses hits and misses.
- BullMQ counters and histograms record processing attempts, including retries. The failure panel counts failed attempts. Worker logs provide terminal-failure details without job payloads.
- Both monitoring services use named data volumes. `make down` preserves dashboard account data and Prometheus samples. The Docker integration test checks scrape discovery, real metrics, browser-facing isolation of the metrics route, Grafana provisioning, and panel queries.
