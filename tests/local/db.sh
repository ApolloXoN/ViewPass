#!/usr/bin/env bash
# Local Postgres for tests. Needs Postgres 15+ installed (initdb, pg_ctl, psql).
#   tests/local/db.sh start   start a throwaway cluster on port 54329
#   tests/local/db.sh reset   recreate the test database, apply shim + migrations
#   tests/local/db.sh test    run the database tests
#   tests/local/db.sh stop
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
PORT="${VP_PG_PORT:-54329}"
DATA="${VP_PG_DATA:-${TMPDIR:-/tmp}/viewpass-pgdata}"
DB="viewpass_test"
SUPER="supa"

BIN="$(pg_config --bindir 2>/dev/null || true)"
if [ -z "$BIN" ] || [ ! -x "$BIN/initdb" ]; then
  BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"
fi
[ -x "$BIN/initdb" ] || { echo "Postgres binaries not found"; exit 1; }

# Postgres refuses to run as root, so hand the cluster to an unprivileged user.
as_pg() {
  if [ "$(id -u)" = "0" ]; then
    id pgtest >/dev/null 2>&1 || useradd -m pgtest
    mkdir -p "$DATA" && chown -R pgtest "$DATA"
    runuser -u pgtest -- "$@"
  else
    "$@"
  fi
}

psql_super() { "$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U "$SUPER" "$@"; }

case "${1:-}" in
  start)
    if [ ! -f "$DATA/PG_VERSION" ]; then
      mkdir -p "$DATA"
      as_pg "$BIN/initdb" -D "$DATA" -U "$SUPER" --auth=trust -E UTF8 >/dev/null
    fi
    as_pg "$BIN/pg_ctl" -D "$DATA" -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" -l "$DATA/server.log" -w start
    ;;
  stop)
    as_pg "$BIN/pg_ctl" -D "$DATA" -m fast stop || true
    ;;
  reset)
    psql_super -d postgres -c "drop database if exists $DB"
    for r in authenticator postgres anon authenticated service_role; do
      psql_super -d postgres -c "drop role if exists $r"
    done
    psql_super -d postgres -c "create database $DB"
    psql_super -d "$DB" -v dbname="$DB" -f "$HERE/shim.sql"
    for f in "$ROOT"/supabase/migrations/*.sql; do
      "$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U postgres -d "$DB" -f "$f"
    done
    echo "database ready"
    ;;
  test)
    psql_super -d "$DB" -f "$HERE/db-tests.sql"
    ;;
  *)
    echo "usage: $0 start|stop|reset|test"; exit 1 ;;
esac
