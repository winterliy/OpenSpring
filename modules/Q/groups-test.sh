#!/bin/sh
set -eu
# Run in a fresh disposable cluster without a TCP listener.
dir=$(mktemp -d "$PWD/modules/Q/pg.XXXXXX")
cleanup() {
  if [ -f "$dir/data/postmaster.pid" ]; then
    pg_ctl -D "$dir/data" -m fast -w stop || return
  fi
  python3 -c 'import sys,shutil;shutil.rmtree(sys.argv[1])' "$dir"
}
trap cleanup EXIT
initdb -D "$dir/data" --no-locale --encoding=UTF8 -A trust >/dev/null
pg_ctl -D "$dir/data" -l "$dir/log" -o "-c listen_addresses='' -k $dir" -w start
psql -X -h "$dir" -d postgres -f modules/Q/groups-test.sql
