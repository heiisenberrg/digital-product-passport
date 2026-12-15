#!/bin/sh
# Entrypoint of the API image (the server, and the one-off `migrate` service).
#
# When DATABASE_URL isn't given, it is built from the POSTGRES_* settings that
# docker-compose.yml passes in, with the user, password and database name
# URL-encoded: a password may hold characters such as @, : or / that would
# otherwise break the URL. A DATABASE_URL that is set (a managed database, say)
# is used as it is.
set -eu

if [ -z "${DATABASE_URL:-}" ]; then
  DATABASE_URL="$(node -e '
    const env = process.env;
    const enc = encodeURIComponent;
    const host = env.POSTGRES_HOST || "postgres";
    process.stdout.write(
      `postgresql://${enc(env.POSTGRES_USER ?? "")}:${enc(env.POSTGRES_PASSWORD ?? "")}` +
        `@${host}:5432/${enc(env.POSTGRES_DB ?? "")}`,
    );
  ')"
  export DATABASE_URL
fi

exec "$@"
