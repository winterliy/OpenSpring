#!/bin/bash
set -eu
cd "$(dirname "$0")"
dir=$(mktemp -d "$PWD/.test-XXXXXX")
trap 'pg_ctl -D "$dir/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf -- "$dir"' EXIT
initdb -D "$dir/db" --no-locale -E UTF8 >/dev/null
pg_ctl -D "$dir/db" -o "-c listen_addresses='' -k $dir" -l "$dir/log" start >/dev/null || { cat "$dir/log"; exit 1; }
psql -X -h "$dir" -d postgres -q -f test.sql
