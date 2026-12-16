# syntax=docker/dockerfile:1

# The API image. Built from the repository root, which holds the pnpm workspace:
#   docker build -f apps/api/Dockerfile .
#
#   deps       installs the API's dependencies (dev ones included) and generates the Prisma client
#   build      compiles the API. docker-compose.yml also runs this stage once as the
#              `migrate` service: it has the Prisma CLI and tsx, for migrations and the seed
#   prod-deps  installs the production dependencies only
#   runtime    the server: production dependencies and the compiled code, run as a non-root user

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS base
# Prisma's migration engine looks for OpenSSL.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
  CI=true
# pnpm, at the version pinned in package.json's packageManager field.
RUN corepack enable
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.cjs ./
COPY apps/api/package.json apps/api/prisma7.config.ts apps/api/
# The postinstall step (`prisma generate`) reads the schema.
COPY apps/api/prisma/schema.prisma apps/api/prisma/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --filter api --store-dir /pnpm/store

FROM deps AS build
COPY apps/api apps/api
RUN pnpm --filter api prisma:generate && pnpm --filter api build
COPY --chmod=755 apps/api/docker-entrypoint.sh /usr/local/bin/dpp-entrypoint
# For the `migrate` service: run the Prisma CLI and tsx straight from node_modules,
# as the non-root `node` user (no pnpm needed at run time).
WORKDIR /repo/apps/api
ENV PATH=/repo/apps/api/node_modules/.bin:$PATH \
  UPLOADS_DIR=/data/uploads \
  CHECKPOINT_DISABLE=1
RUN mkdir -p /data/uploads && chown node:node /data/uploads
USER node
ENTRYPOINT ["dpp-entrypoint"]

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.cjs ./
COPY apps/api/package.json apps/api/
# --ignore-scripts: the only install scripts are Prisma's CLI setup, which the server
# doesn't use (the compiled Prisma client queries through the pg driver).
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --prod --ignore-scripts --filter api --store-dir /pnpm/store

# Alpine: the server needs no OpenSSL or other system library (Prisma queries
# through the pg driver). prod-deps installs on Debian, which works because no
# dependency is a native addon: one that is would need installing on Alpine.
FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production \
  PORT=4000 \
  UPLOADS_DIR=/data/uploads
WORKDIR /repo/apps/api
# Same layout as the workspace: apps/api/node_modules links into /repo/node_modules/.pnpm.
COPY --from=prod-deps /repo/node_modules /repo/node_modules
COPY --from=prod-deps /repo/apps/api/node_modules ./node_modules
COPY --from=build /repo/apps/api/package.json ./
COPY --from=build /repo/apps/api/dist ./dist
COPY --chmod=755 apps/api/docker-entrypoint.sh /usr/local/bin/dpp-entrypoint
# Uploaded files live in a volume mounted here; the server writes to it as `node`.
RUN mkdir -p /data/uploads && chown node:node /data/uploads
USER node
EXPOSE 4000
ENTRYPOINT ["dpp-entrypoint"]
CMD ["node", "dist/main.js"]
