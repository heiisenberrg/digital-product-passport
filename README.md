# Digital Product Passport

[![CI](https://github.com/heiisenberrg/digital-product-passport/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/heiisenberrg/digital-product-passport/actions/workflows/ci.yml)

Manage a product catalogue, publish versioned passports and track QR scans. Each product keeps the same public link and printed QR code across releases. Customers can open a passport, download documents and export a PDF without an account.

[Quick start](#quick-start) · [Local accounts](#local-accounts) · [Walkthrough](#walkthrough) · [API](#api) · [Architecture](docs/ARCHITECTURE.md) · [Tests](#tests)

## Quick start

Install Docker with Compose v2. Docker runs the entire stack, including PostgreSQL, Redis, the NestJS API and the Next.js web app.

**From a ZIP**, extract the archive and open a terminal in the folder containing `docker-compose.yml`. **From GitHub**, clone the repository first.

```sh
git clone https://github.com/heiisenberrg/digital-product-passport.git
cd digital-product-passport
```

For a fresh installation, copy the example settings and start the services.

```sh
cp .env.example .env
docker compose up --build -d --wait
```

On Windows PowerShell, use `Copy-Item .env.example .env` for the copy step. Keep your existing `.env` if you have already configured this installation.

Open **[http://localhost:3000/login](http://localhost:3000/login)** when the command finishes. The first build can take several minutes. The `migrate` container applies pending Prisma migrations, runs the seed by default and exits with code 0. The API and web containers then start.

## Local accounts

Both accounts work immediately on a new database with the supplied [example settings](.env.example).

| Role | Email | Local password |
| --- | --- | --- |
| Administrator | `admin@nordvik.io` | `local-only-admin-password` |
| Editor | `editor@nordvik.io` | `local-only-editor-password` |

- **Editors** create and edit products, manage uploads, publish passports and view analytics.
- **Administrators** can also manage users, categories and organization settings, review the audit log, unpublish passports, and delete or restore products.

The hosted demo uses the same email addresses with **separate private passwords**. The passwords above are public and intended only for local testing. Accounts created through **Users** must replace their temporary password on the sign-in screen and then sign in again.

The [seed script](apps/api/prisma/seed.ts) creates missing demo accounts using `SEED_ADMIN_PASSWORD` and `SEED_EDITOR_PASSWORD`. Repeating the seed preserves existing passwords. To add the current addresses to an older local installation, rebuild and start the stack with `SEED_ON_START=true`. Earlier accounts and their history remain in the database.

## Walkthrough

A fresh installation includes Nordvik Outdoor, 12 products, eight published passports, sample images and PDFs, and about 600 scan events across 14 days.

1. Sign in as the **editor**. In **Products**, search for `NVK-JKT-2041` and open **Arctic Trail Shell Jacket**. Review its materials, sustainability figures, certifications, documents and images.
2. Open **Version history** and compare two releases. Edit and save the description, then preview it. The public page still shows the previous release until you publish.
3. Publish the change and open the public passport in a private browser window. The version changes while the UUID and QR code stay the same. Download the passport PDF or a supporting document.
4. To simulate a scan on the same computer, copy the UUID from the public URL and replace `PUBLIC_ID` in the link below. Open it in your browser, then check **Analytics** for the latest scan.

   ```text
   http://localhost:3000/q/PUBLIC_ID
   ```

5. Sign out and sign in as the **administrator**. Visit **Users** and **Organization → Audit log** to see how permissions and activity records differ.

For a new product, the publishing checklist requires a description, production date, country of origin, cover image and all five sustainability fields. Materials are optional. If supplied, their percentages must total 100%.

### What to look for

- **Catalogue.** Full-text search, status, category and country filters, sorting and pagination. The URL preserves list state when you navigate back. Administrators can restore soft-deleted products.
- **Uploads.** Drag and drop cover images, gallery images and PDFs. The API checks file contents and limits images to 5 MB and PDFs to 20 MB.
- **Verification.** Each release stores a snapshot and its SHA-256 digest. The badge reports whether the snapshot matches that digest. The API checks a file’s recorded hash against the published version before serving it. These checks cannot establish whether a supplier’s claims are true.
- **Analytics.** QR redirects and direct page views are counted separately. The public page skips its direct-view beacon after a QR redirect. Requests above the scan limit still redirect without recording an event. Analytics results can be cached for 10 seconds.
- **Location.** The API estimates country from public IPv4 addresses using [IP2Location LITE](https://lite.ip2location.com) data through `ip3country`. A local address, unknown address or native IPv6 address can have no country. Browser language is recorded separately.
- **Interface.** English and Italian, light and dark themes, responsive layouts and reduced-motion support. Product content stays in the language entered by the editor.

## API

| Resource | Local URL or file |
| --- | --- |
| Web application | [localhost:3000](http://localhost:3000) |
| System status | [localhost:3000/status](http://localhost:3000/status) |
| Swagger UI | [localhost:4000/docs](http://localhost:4000/docs) |
| OpenAPI JSON | [Running API](http://localhost:4000/docs-json) · [Repository copy](docs/openapi.json) |
| API health | [localhost:4000/health](http://localhost:4000/health) |

The API listens on port 4000. Next.js forwards browser requests from `/api/*` to the API and forwards `/q/*` unchanged. The public page at port 3000 renders HTML. The corresponding passport endpoint at port 4000 returns JSON.

| Operation | API route |
| --- | --- |
| Sign in, replace a temporary password, renew a session, sign out | `POST /auth/login`, `POST /auth/first-password`, `POST /auth/refresh`, `POST /auth/logout` |
| List and create products | `GET /products`, `POST /products` |
| Read, update or soft-delete a product | `GET /products/{id}`, `PATCH /products/{id}`, `DELETE /products/{id}` |
| Publish a version | `POST /products/{id}/publish` |
| Read a public passport or record a QR scan | `GET /passport/{publicId}`, `GET /q/{publicId}` |
| Read dashboard totals and analytics | `GET /dashboard`, `GET /analytics` |

The browser uses HttpOnly cookies for a 15-minute JWT and a rotating seven-day refresh token. Login also returns an access token for API clients. Refresh replaces the cookies and returns only the expiry interval. The API checks account status, password version and permissions on protected requests.

## Project structure

| Location | Contents |
| --- | --- |
| [apps/api](apps/api) | NestJS, TypeScript, Prisma, authentication, catalogue, publishing, tracking and analytics |
| [apps/web](apps/web) | Next.js App Router, React, Material UI, TanStack Query and a typed API client |
| [Database schema](apps/api/prisma/schema.prisma) · [Migrations](apps/api/prisma/migrations) | PostgreSQL tables, constraints and indexes |
| [Seed accounts](apps/api/prisma/data/users.ts) · [Sample data](apps/api/prisma/demo) | Demo roles, product fixtures, published versions and scans |
| [Compose](docker-compose.yml) · [API Dockerfile](apps/api/Dockerfile) · [Web Dockerfile](apps/web/Dockerfile) | Container builds, service dependencies and persistent volumes |
| [Architecture](docs/ARCHITECTURE.md) | Request flow, data model, design decisions, security and scaling |
| [API integration tests](apps/api/test) · [Browser tests](e2e/tests) | HTTP, database, accessibility and end-to-end checks |

## Local development

For hot reload, use Node.js 24, pnpm 10 and Docker. Run these commands from a fresh checkout. The root `.env` configures Compose, `apps/api/.env` configures the API and seed, and `apps/web/.env.local` tells Next.js where to reach the API.

```sh
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
corepack enable
pnpm install --frozen-lockfile
docker compose up -d --wait postgres redis
pnpm --filter api db:deploy
pnpm db:seed
```

Run `pnpm dev:api` and `pnpm dev:web` in separate terminals. The same [local accounts](#local-accounts) apply. The Docker stack stores uploads in a volume, while the development API uses `apps/api/uploads`. Use a separate database for each mode if you switch between them.

### Configuration

| Setting | Purpose |
| --- | --- |
| `WEB_PORT`, `API_PORT`, `POSTGRES_PORT`, `REDIS_PORT` | Host ports. Defaults are 3000, 4000, 5432 and 6379. |
| `APP_ORIGIN`, `PUBLIC_BASE_URL` | Browser origin for writes and base URL for public links and QR codes. Both default to `http://localhost:3000`. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Compose builds the API connection string from these values. For hot reload, match them in `DATABASE_URL` in the API environment. |
| `SEED_ON_START` | Defaults to `true`. Set to `false` to run migrations without creating sample data. |
| `SEED_ADMIN_PASSWORD`, `SEED_EDITOR_PASSWORD` | Initial local passwords. Each must have at least 12 characters. |
| `JWT_SECRET` | Signing secret of at least 32 characters. Replace the example before hosting. |
| `TRUST_PROXY` | Trusted proxy hops for client IP detection. The Compose default is 1 for Next.js. The hosted demo uses 2 for Caddy and Next.js. |
| `REDIS_URL`, `UPLOADS_DIR`, `LOG_LEVEL` | Cache and shared limits, file storage path and logging. When Redis is unavailable, the API can serve database reads and count rate limits in memory. |
| `API_INTERNAL_URL` | API address used by Next.js. Defaults to `http://localhost:4000` for development and `http://api:4000` in Compose. |

## Tests

Run from the repository root after installing the workspace dependencies. Integration tests need PostgreSQL and Redis. They use a separate database ending in `_test` and Redis database 15 by default.

```sh
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
pnpm test:int
pnpm --filter api test:cov
```

For browser tests, start the full local stack with the default credentials. Playwright creates sample data, so use a local test instance. The following example uses a POSIX shell.

```sh
pnpm --filter e2e exec playwright install chromium
E2E_ADMIN_PASSWORD=local-only-admin-password SEED_EDITOR_PASSWORD=local-only-editor-password pnpm test:e2e
```

Use `E2E_BASE_URL` for another web address. The tests cover sign-in, permissions, product publication, QR tracking, PDFs, Italian translations, responsive layouts and accessibility. Run `pnpm --filter e2e report` to open the report.

## Migrations and deployment

When changing the Prisma schema, run `pnpm db:migrate` locally and commit the generated SQL with the schema. After API contract changes, run `pnpm --filter api openapi:export` followed by `pnpm --filter web api:types` and commit both generated files.

[GitHub Actions](.github/workflows/ci.yml) runs on pull requests and pushes to `main`. It checks lint, formatting, types, unit and component tests, API integration coverage, OpenAPI consistency, browser tests and Docker builds. The API coverage thresholds are 95% for statements, functions and lines and 85% for branches.

The hosted demo runs on Google Compute Engine behind Caddy. A timer on that VM checks the public repository every three minutes. After CI passes for the current commit on `main`, the VM builds images, backs up PostgreSQL, runs `prisma migrate deploy` with seeding disabled and checks the new services. A failed switch pauses deployment and attempts to restore the previous application. Database migrations remain applied. Local installations run independently of this timer.

## Troubleshooting

- **Startup fails.** Run `docker compose ps -a` and `docker compose logs migrate api web`. A completed migration container with exit code 0 is expected.
- **Port already in use.** Change the relevant host port in `.env`. When changing `WEB_PORT`, update `APP_ORIGIN` and `PUBLIC_BASE_URL` to match.
- **Login fails.** Check that seeding ran and use the password configured when the account was created. Changing a seed password in `.env` leaves existing passwords intact.
- **Phone cannot open a local QR code.** Set both URLs to an address the phone can reach, such as `http://192.168.1.20:3000`, restart the stack and download the QR code again. Use a trusted network.
- **Stop or reset.** `docker compose down` keeps the database and uploads. **`docker compose down -v` deletes both volumes.** Use it only to discard a local installation.

## License

[MIT](LICENSE)
