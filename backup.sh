#!/bin/sh
set -eu
umask 077
: "${PGSERVICE:?Configure a PostgreSQL service with TLS and an external password file}"
: "${BACKUP_AGE_RECIPIENT:?Configure the public age recipient}"
: "${BACKUP_DIRECTORY:?Configure a protected destination directory}"
if [ "${PGSSLMODE:-}" != verify-full ]; then
  printf '%s\n' 'Set PGSSLMODE=verify-full for the remote database.' >&2
  exit 1
fi
work=$(mktemp -d)
stage=$(mktemp -d "$BACKUP_DIRECTORY/.market.XXXXXX")
trap 'rm -rf -- "$work" "$stage"' EXIT
pg_dump --format=custom --schema=public --schema=private --file="$work/market.dump"
pg_restore --list "$work/market.dump" >/dev/null
age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" --output "$stage/market.dump.age" "$work/market.dump"
(cd "$stage" && sha256sum market.dump.age > SHA256SUMS)
name="market-$(date -u +%Y%m%dT%H%M%SZ)-${stage##*.}"
mv -- "$stage" "$BACKUP_DIRECTORY/$name"
printf '%s\n' "$BACKUP_DIRECTORY/$name"
