#!/bin/sh
set -eu

# Validate before inserting the endpoint and username into the YAML.
case "$GRAFANA_CLOUD_METRICS_ID" in
  ''|*[!0-9]*) echo 'Expected a numeric Grafana Cloud metrics instance ID' >&2; exit 1 ;;
esac
case "$GRAFANA_CLOUD_METRICS_URL" in
  https://*.grafana.net/api/prom/push)
    host=${GRAFANA_CLOUD_METRICS_URL#https://}
    host=${host%/api/prom/push}
    case "$host" in
      *[!a-zA-Z0-9.-]*) echo 'Invalid Grafana Cloud hostname' >&2; exit 1 ;;
    esac ;;
  *) echo 'Expected the Grafana Cloud HTTPS remote write URL ending in /api/prom/push' >&2; exit 1 ;;
esac
if [ ! -s /run/secrets/grafana_cloud_token ]; then
  echo 'Set GRAFANA_CLOUD_TOKEN to a token with metrics:write access' >&2
  exit 1
fi

# Reuse the same API and worker discovery rules as local Prometheus.
config=/tmp/teamflow-prometheus.yml
cat /etc/prometheus/prometheus.yml > "$config"
cat >> "$config" <<EOF

remote_write:
  - url: "$GRAFANA_CLOUD_METRICS_URL"
    follow_redirects: false
    basic_auth:
      username: "$GRAFANA_CLOUD_METRICS_ID"
      password_file: /run/secrets/grafana_cloud_token
EOF

if [ "$1" = check ]; then
  exec /bin/promtool check config "$config"
fi
exec /bin/prometheus --config.file="$config" --storage.tsdb.path=/prometheus
