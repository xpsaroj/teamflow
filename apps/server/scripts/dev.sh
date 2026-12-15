#!/bin/sh
set -eu

./node_modules/.bin/tsc
./node_modules/.bin/tsc --watch --preserveWatchOutput &
compiler_pid=$!
node --watch --watch-preserve-output "${1:-dist/main.js}" &
server_pid=$!

cleanup() {
  kill "$compiler_pid" "$server_pid" 2>/dev/null || true
  wait "$compiler_pid" "$server_pid" 2>/dev/null || true
}

trap cleanup EXIT
trap 'exit 0' INT TERM
wait "$server_pid"
