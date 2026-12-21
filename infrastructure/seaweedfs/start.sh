#!/bin/sh
set -eu

case "${OBJECT_STORAGE_BUCKET:-}" in
  ''|*[!a-z0-9-]*) exit 1 ;;
esac
case "${OBJECT_STORAGE_ACCESS_KEY:-}" in
  ''|*[!A-Za-z0-9_-]*) exit 1 ;;
esac
case "${OBJECT_STORAGE_SECRET_KEY:-}" in
  ''|*[!A-Za-z0-9_-]*) exit 1 ;;
esac

umask 077
mkdir -p /tmp/teamflow
cd /tmp/teamflow
# The embedded services share short-lived request tokens. Their signing keys
# are local to this process and independent of the application's S3 keys.
new_key() {
  od -An -N32 -tx1 /dev/urandom | tr -d '[:space:]'
}
for scope in signing signing.read filer_signing filer_signing.read; do
  key=$(new_key)
  test "${#key}" -eq 64
  printf '[jwt.%s]\nkey = "%s"\nexpires_after_seconds = 30\n' "$scope" "$key"
done > security.toml
cat > s3.json <<EOF
{"identities":[{"name":"teamflow","credentials":[{"accessKey":"$OBJECT_STORAGE_ACCESS_KEY","secretKey":"$OBJECT_STORAGE_SECRET_KEY"}],"actions":["Read:$OBJECT_STORAGE_BUCKET","Write:$OBJECT_STORAGE_BUCKET","List:$OBJECT_STORAGE_BUCKET"]}]}
EOF
exec weed mini -dir=/data -bucket="$OBJECT_STORAGE_BUCKET" -s3.config=/tmp/teamflow/s3.json \
  -admin.allowInsecureBind=false -webdav.allowInsecureBind=false -mq.broker=false \
  -s3.iam=false -s3.port.iceberg=0
