# syntax=docker/dockerfile:1

# The web app's image. Built from the repository root, which holds the pnpm workspace:
#   docker build -f apps/web/Dockerfile .
#
#   deps     installs the web app's dependencies
#   build    `next build` in standalone mode: a server.js with only the files it needs
#   runtime  that standalone server, run as a non-root user

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
  CI=true \
  NEXT_TELEMETRY_DISABLED=1
# pnpm, at the version pinned in package.json's packageManager field.
RUN corepack enable
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.cjs ./
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --filter web --store-dir /pnpm/store

FROM deps AS build
COPY apps/web apps/web
# Where the Next.js server reaches the API. next.config.ts reads it when the build
# runs, to write the /api and /q rewrites, so it is a build argument as well as a
# runtime setting.
ARG API_INTERNAL_URL=http://api:4000
ENV API_INTERNAL_URL=${API_INTERNAL_URL} \
  NEXT_OUTPUT=standalone
RUN pnpm --filter web build

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
ARG API_INTERNAL_URL=http://api:4000
ENV NODE_ENV=production \
  NEXT_TELEMETRY_DISABLED=1 \
  PORT=3000 \
  HOSTNAME=0.0.0.0 \
  API_INTERNAL_URL=${API_INTERNAL_URL}
WORKDIR /app
# The standalone output mirrors the workspace: the server is apps/web/server.js.
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
# Next.js keeps its runtime cache under .next, so that folder belongs to `node`.
RUN chown -R node:node /app/apps/web/.next
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
