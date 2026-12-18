# Digital Product Passport

A platform where a company records its products (materials, sustainability figures,
certifications, documents, pictures) and publishes a **digital product passport** for
each one: a public page behind a QR code, with a frozen version of the data and its
content hash. Every QR scan and page view is recorded and shown in the back office's
analytics.

- **Back office** (sign-in): dashboard, products and their 7-tab editor, passports, analytics,
  users, categories, organization, settings.
- **Public passport** (no sign-in): `/passport/{uuid}`, responsive, with PDF downloads and
  a "Verified" badge: the published data still matches its hash, an integrity check rather
  than proof against someone with database access.
- **API**: NestJS, the brief's exact paths (`POST /auth/login`, `GET /products`, …), documented
  with Swagger.

How it is built and why: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Quick start (Docker)

You need **Docker** with Compose v2 (Docker Desktop, Colima or OrbStack).

```bash
git clone <this repository> digital-product-passport
cd digital-product-passport
cp .env.example .env
docker compose up --build
```

The first build takes a few minutes. When the log shows `web-1 … Ready`, open:

| What | Where |
|---|---|
| The app | http://localhost:3000 |
| Swagger UI (API docs, try it out) | http://localhost:4000/docs |
| OpenAPI document | http://localhost:4000/docs-json (also committed as [docs/openapi.json](docs/openapi.json)) |

Sign in with one of the two seeded people (passwords from `.env`):

| Person | Role | Email | Password |
|---|---|---|---|
| Elena Rossi | Administrator | `elena.rossi@nordvik.example` | `SEED_ADMIN_PASSWORD` (`local-only-admin-password`) |
| Marco Bianchi | Editor | `marco.bianchi@nordvik.example` | `SEED_EDITOR_PASSWORD` (`local-only-editor-password`) |

**What starts:** `postgres`, then `migrate` (applies the committed migrations and runs the
seed, then exits), then `api`, then `web`. Each waits for the previous one to be healthy.

**What the seed puts in a new database** (fictional company *Nordvik Outdoor*): 249
countries, 8 categories, the two people above, 12 products with materials and
sustainability figures, 8 of them published (the jacket three times, so it is at version
3), placeholder pictures and PDFs, and about 600 scans over the last 14 days. It is safe to
run again: it never duplicates or overwrites, and it adds the sample products and the demo
only to an organization that has published nothing and has no products of its own (deleted
ones count). A first start cut off midway is finished by the next.

**Stop:** `Ctrl+C`, or `docker compose down`. **Start over with an empty database:**
`docker compose down -v` (removes the database and uploaded files), then `up` again.

> The values in `.env.example` are for your own machine only. They are published in this
> repository: replace every password and `JWT_SECRET` before running the app anywhere else.
> When `APP_ORIGIN` is https, the API refuses to start with the example `JWT_SECRET`, or
> with `PUBLIC_BASE_URL` unset or at localhost (QR codes would point there).

### Try it

1. Sign in as Elena. The **Dashboard** shows the totals, the week's scans and what needs attention.
2. **Products → New product**, fill the tabs, upload a cover, then **Publish** in the editor's
   header. The product gets a passport, a QR code and a public URL.
3. Open the passport (**Product Passports**, or **Open passport** in the editor), or scan its
   QR code.
4. Simulate a phone scan, then watch **Analytics**:
   ```bash
   curl -i -H 'User-Agent: Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' \
        -H 'Accept-Language: it-IT' http://localhost:3000/q/<passport uuid>
   ```
   The answer is a `302` to `/passport/<uuid>?src=qr`, and the scan appears with iOS,
   Mobile Safari, it-IT and Italy.
5. Sign in as Marco (Editor): the Administration pages (Users, Categories, Organization) and
   Delete are not offered, and the API answers `403` if asked directly.

---

## Local development

The database runs in Docker; the two apps run on your machine with hot reload.

**You need:** Node.js 24 and pnpm 10 (`corepack enable` gives you the pinned version),
plus Docker for the database.

```bash
cp .env.example .env                        # database settings for docker compose
cp apps/api/.env.example apps/api/.env      # the API's settings (match the root .env)
cp apps/web/.env.example apps/web/.env.local
corepack enable
pnpm install                                # also generates the Prisma client

docker compose up -d postgres redis         # the database (127.0.0.1:5432) and Redis (:6379)
pnpm db:migrate                             # apply the migrations
pnpm db:seed                                # reference data, the two people, the demo

pnpm dev:api                                # http://localhost:4000 (Swagger at /docs)
pnpm dev:web                                # http://localhost:3000
```

The web app forwards `/api/*` and `/q/*` to the API, so the browser only ever talks to
`localhost:3000`.

Redis is optional: with `REDIS_URL` empty in `apps/api/.env`, the API runs without a cache
and counts rate limits in its own memory. If Redis stops while the API runs, pages come
from the database until it is back; System status shows the cache as Down.

The full stack and local development share the database (same Compose project), but not
uploaded files: the stack keeps them in a Docker volume, `pnpm dev:api` in
`apps/api/uploads`. Use one or the other with a given database, or start over.

### Commands

Run from the repository root.

| Command | What it does |
|---|---|
| `pnpm dev:api` / `pnpm dev:web` | The API / web app with hot reload |
| `pnpm build` | Builds both apps |
| `pnpm lint` | oxlint, type-aware (the API and the Playwright tests), and ESLint (web) |
| `pnpm typecheck` | TypeScript in both apps and the Playwright tests |
| `pnpm test` | Unit tests of both apps and the web app's component tests (Vitest) |
| `pnpm test:int` | The API's integration tests: the real app on a real database (see *Tests*) |
| `pnpm --filter api test:cov` | Both of the API's suites with coverage; fails below 95 % (85 % of branches) |
| `pnpm test:e2e` | Playwright: the running stack in a browser, with axe (see *Tests*) |
| `pnpm format:check` | Prettier, as CI runs it (`pnpm --filter <app> format` fixes) |
| `pnpm db:migrate` | Applies new migrations (`prisma migrate dev`), regenerates the client |
| `pnpm db:seed` | Runs the seed (safe to repeat) |
| `pnpm db:reset` | Drops the database, re-applies every migration, runs the seed |
| `pnpm db:studio` | Prisma Studio, a table browser |
| `pnpm --filter api openapi:export` | Writes `docs/openapi.json` from the code |
| `pnpm --filter web api:types` | Regenerates the web app's API types from `docs/openapi.json` |

### Environment variables

Every value is checked when the app starts; a missing or invalid one stops it with a
message naming the variable.

**Root `.env`** (docker compose)

| Variable | Default in `.env.example` | Meaning |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `dpp`, `local-only-db-password`, `dpp` | The database's account and name |
| `POSTGRES_PORT` | `5432` | The database's port on this machine (127.0.0.1 only) |
| `REDIS_PORT` | `6379` | Redis's port on this machine (127.0.0.1 only) |
| `WEB_PORT`, `API_PORT` | `3000`, `4000` | The ports of the web app and the API on this machine |
| `APP_ORIGIN` | `http://localhost:3000` | The web app's address as the browser sees it. Writes are accepted only from it (CSRF); cookies are Secure when it is https |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | Where public passport pages live. QR codes and passport links start with it |
| `JWT_SECRET` | `local-only-…` | Signs sign-in tokens, at least 32 characters (`openssl rand -base64 32`) |
| `LOG_LEVEL` | `info` | `fatal` … `trace`, or `silent` |
| `SEED_ON_START` | `true` | Run the seed when the stack starts |
| `SEED_ADMIN_PASSWORD`, `SEED_EDITOR_PASSWORD` | `local-only-…` | First passwords of the two seeded people (at least 12 characters). A password changed in the app is kept |

**`apps/api/.env`** (the API on your machine): the same API settings, plus
`DATABASE_URL` (e.g. `postgresql://dpp:local-only-db-password@localhost:5432/dpp`),
`TRUST_PROXY` (`loopback`: whose `X-Forwarded-For` to believe; the web app adds the address
that reached it. `1` when only the web app can reach the API, as in Docker), `UPLOADS_DIR`
(`uploads`, relative to `apps/api`) and `REDIS_URL` (`redis://localhost:6379`; empty: no
cache, rate limits counted in memory). Inside Docker the API uses the stack's own Redis.

**`apps/web/.env.local`**: `API_INTERNAL_URL`, where the web server reaches the API
(`http://localhost:4000`; `http://api:4000` inside Docker).

### Tests

- **Unit** (`pnpm test`): the business rules (materials total, publish readiness, snapshot
  and hash, user-agent parsing, dates and time zones, dashboard and analytics figures) and
  the web app's helpers.
- **Components** (`pnpm test`, in the web app): Testing Library on happy-dom, for the parts
  with behaviour: sign-in and its errors, the upload area, the PDF button and its retry
  toast, the public passport's states.
- **Integration** (`pnpm test:int`): every endpoint through HTTP against a real
  PostgreSQL. They use their own database, `<your database>_test`, created and migrated
  automatically, so your data is never touched. Needs `docker compose up -d postgres redis`:
  the cache tests use database 15 of that Redis (or `REDIS_TEST_URL`); the others run
  without Redis. `pnpm --filter api test:cov` runs them with the unit tests and measures
  coverage (about 97 % of statements); it fails below 95 % (85 % of branches).
- **End to end** (`pnpm test:e2e`): Playwright drives the running stack (`docker compose up`,
  or the apps built and started) in Chromium:
  - a journey: sign in, create a product, fill every tab (materials, sustainability, a cover
    and a gallery picture, a certification and a user manual), preview, publish, open the
    public passport and its PDF, scan its QR code, find the scan in Analytics. It runs with
    motion on and checks that every animation ends in place;
  - Italian (`italian.spec.ts`): English by default, even for an Italian browser; the switch
    changes the words in place, is remembered after a reload and keeps what was typed; the
    menu, the editor, the public passport and its PDF in Italian;
  - axe (WCAG 2.2 AA) on every page, light and dark: no serious or critical violation;
  - every page at 375, 768 and 1280 px: nothing scrolls sideways or escapes a scrolling
    table, a screenshot of each in the report (`pnpm --filter e2e report`);
  - an `X-Forwarded-For` a client makes up doesn't get round the sign-in limit.

  It signs in as the seeded administrator: set `E2E_ADMIN_PASSWORD` to `SEED_ADMIN_PASSWORD`,
  run the API with `TRUST_PROXY=1` (as in Docker),
  and `E2E_BASE_URL` if the web app isn't on `http://localhost:3000`. The first time,
  `pnpm --filter e2e exec playwright install chromium`. It adds a product each run.
- **CI** (`.github/workflows/ci.yml`, on every pull request and push to `main`): lint,
  types, formatting and unit tests; the integration tests with the coverage gate and a check
  that `docs/openapi.json` and the web app's API types match the code; the end-to-end
  suite on a freshly seeded database; and both Docker images built. Postgres and Redis run
  as services; the report and coverage are kept as artifacts.

---

## Project structure

```
apps/
  api/                  NestJS 12 API (ESM, TypeScript, Prisma 7, Vitest)
    prisma/             schema.prisma, migrations/ (committed), seed.ts, data/, demo/
    src/
      auth/             sign-in, refresh, sign-out, the signed-in account
      products/         products and their materials, sustainability, images,
                        certifications, documents
      passports/        publishing (snapshot, version, hash), public passports, QR codes
      tracking/         QR redirect /q/{uuid}, page-view beacon, user-agent and country
      analytics/        GET /analytics
      dashboard/        GET /dashboard
      cache/            Redis: the cache, its invalidation, shared rate limits
      users/ organization/ catalog/ files/ health/
      common/ config/   errors (problem+json), validation, OpenAPI, dates, env schema
    test/               integration tests (the real app over HTTP)
    Dockerfile
  web/                  Next.js 16 app (App Router, React 19, MUI 9, TanStack Query)
    src/
      app/              routes: (app)/… the back office, passport/[publicId], login
      features/         one folder per area: api hooks, components, pure helpers
      components/       app shell, shared UI
      lib/api/          typed API client (generated from docs/openapi.json)
      theme/            design tokens, light and dark
      test/             component-test helpers: providers, fixtures
    Dockerfile
e2e/                    Playwright: the journey, axe and layouts (pnpm test:e2e)
.github/workflows/      CI
docs/
  ARCHITECTURE.md       the architecture document
  openapi.json          the API contract, exported from the code
docker-compose.yml      the full stack, or only the database
```

---

## Features, mapped to the brief

**Core**

- [x] Sign-in with email and password; Administrator and Editor roles; JWT (access token
  15 min + rotating refresh token, both in httpOnly cookies)
- [x] Users created by an administrator must replace their temporary password on the
  sign-in page and then sign in again. The two seeded accounts sign in directly.
- [x] Dashboard: total products, published passports, generated QR codes, total passport views
  (plus the week's scans, most viewed and what needs attention)
- [x] Products: name, SKU, serial number, category, description, production date, country of
  origin, status (Draft / Published)
- [x] Materials (name, %, country of origin, recyclable), totalling 100%
- [x] Sustainability: carbon footprint, water consumption, recycled material %, repairability
  score, recyclable
- [x] Certifications with issuing authority, dates and a PDF
- [x] Documents: user manual, warranty, technical datasheet
- [x] Images: cover and gallery
- [x] Publish: a UUID, a QR code and the public URL `/passport/{uuid}`; re-publishing adds a
  version under the same UUID and QR code, when something on the passport changed
- [x] Public page: header (logo, picture, name, SKU, serial, Verified badge), information,
  materials, certifications and documents with downloads, sustainability cards, passport
  information (ID, dates, version, status, verification)
- [x] Scan tracking: time, IP, browser, OS, language, approximate country from a local IPv4 lookup.
  This product includes [IP2Location LITE data](https://lite.ip2location.com) via `ip3country`.
  Private, unknown and native IPv6 addresses have no country. Browser language is recorded separately.
- [x] Analytics: scans today, weekly scans, most viewed products, latest scans (plus breakdowns
  by country, browser, OS and language)
- [x] Back office: navigation, product list (picture, name, SKU, status, QR, views, actions:
  view, edit, delete, open passport, download QR), the 7-tab editor with a preview identical
  to the public page
- [x] The required endpoints at their exact paths: `POST /auth/login`, `GET/POST /products`,
  `PATCH/DELETE /products/{id}`, `POST /products/{id}/publish`, `GET /passport/{uuid}`,
  `GET /analytics`, `GET /dashboard`
- [x] Deliverables: source code, both projects, Docker Compose, migrations and seed, Swagger /
  OpenAPI, this README, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

**Bonus**

- [x] Full-text search, pagination and advanced filtering: products by name, SKU or serial
  number (whole words, word starts and parts of codes, best matches first), passports by
  product or passport ID, users by name or email; status, category and country filters;
  sortable columns; pages of 25, 50 or 100; the address bar keeps it all. Analytics narrows to one product
- [x] Soft delete with restore and unpublish: administrators see the deleted products under
  Products › Deleted and restore one (its passport is active again, same ID, QR code and
  version; refused while another product has its SKU and serial number), and unpublish a
  passport from the editor's More actions or the Passports page (its link then says it's no
  longer available; publishing again brings it back as the next version)
- [x] Passport version history and diff: the editor's Version history lists every version
  (who published it, when, its content hash, which is live) and any saved changes not yet
  published, and the Passports page lists the selected passport's versions beside the
  table; each version opens as its passport page showed it, and Compare shows what
  changed between two versions, or between the live one and the saved changes, section by
  section with a word-level diff of the description. Products with saved changes say
  "Published · changes pending" in the list and the editor, and the list counts them
- [x] Audit logs: every change in the back office (products and each of their sections,
  publishing, users, passwords, categories, the organization), and every sign-in, is recorded
  with who, when, the fields before and after, the request id and the IP address, in the same
  transaction as the change. Administrators read it under Organization › Audit log, filtered by
  person, kind of change and days; the dashboard shows the latest five changes; each
  product's editor shows its audit trail and its whole History. Entries can't be changed or
  deleted, even in SQL
- [x] Redis caching: the dashboard (30 s), analytics (10 s) and public passports (an hour)
  are kept in Redis, and any change in the back office makes the organization's cached pages
  stale at once, on every API instance. The sign-in and tracking limits are counted in Redis
  too, so they hold across instances. Redis is optional: without it, or while it is down,
  everything comes from the database and System status shows the cache as Off or Down
- [x] Drag-and-drop uploads: images, PDFs, certificates and the logo are dropped on their
  zone or chosen with a button, and each file shows its progress and can be cancelled while
  it uploads. Files are checked in the browser with the API's rules (type, size, no SVG)
  before a byte is sent, and the API still checks their bytes. The gallery is reordered by
  dragging, or with the keyboard (Space to pick up, arrows to move), each step announced to
  screen readers
- [x] PDF export: a passport downloads as an A4 PDF from its public page, the editor's
  header and the Passports page: the organization's logo, the product, its cover, the QR
  code, materials, sustainability figures, certifications and documents, with page numbers
  and the version it was made from. It's made from the published version each time it's
  asked for, so it always matches the passport's link. The button says when the PDF is being
  prepared, and offers Try again if it fails
- [x] Italian: an EN | IT switch (sign-in, the sidebar, Settings, the public passport)
  changes every word of the interface in place, and is remembered in a cookie. Dates and
  numbers follow ("8 dic 2026", "1.234,5"), the public passport and its PDF come in the
  visitor's choice, and a page never flashes English first. The products' own data stays
  as written, and the API's messages stay English (see ARCHITECTURE)
- [x] Automated test suites and CI: component tests for the web app, a Playwright journey
  through the whole stack, axe on every page in light and dark, layouts at 375, 768 and
  1280 px, and a 95 % coverage gate on the API (it is at about 97 %). GitHub Actions runs
  all of it, plus lint, types, an OpenAPI drift check and both Docker images, on every pull
  request

---

## Troubleshooting

- **`port is already allocated` / address in use:** something else uses 3000, 4000, 5432
  or 6379. Set `WEB_PORT`, `API_PORT`, `POSTGRES_PORT` or `REDIS_PORT` in `.env`; if you change `WEB_PORT`, set
  `APP_ORIGIN` and `PUBLIC_BASE_URL` to the new address too.
- **`migrate` exits with an error:** read it with `docker compose logs migrate`. "Invalid seed
  configuration" means `SEED_ADMIN_PASSWORD` or `SEED_EDITOR_PASSWORD` is missing or shorter
  than 12 characters.
  The seed needs only those two, `DATABASE_URL` (Compose sets it), and `APP_ORIGIN` and
  `UPLOADS_DIR` if you set them; not `JWT_SECRET`, which only the API checks.
- **The API won't start:** `docker compose logs api`. "Invalid environment configuration" lists
  each setting that is missing or wrong (often `JWT_SECRET`, at least 32 characters).
- **Signing in says the password is wrong after changing `SEED_*_PASSWORD`:** the seed sets a
  password only when it creates the person. Change it in the app (Users), or start over
  with `docker compose down -v`.
- **Pictures are missing after switching between the stack and `pnpm dev:api`:** the two keep
  uploaded files in different places (see *Local development*).
- **The end-to-end test "a made-up X-Forwarded-For…" fails:** the API believes more than the
  web app's hop, so your machine may choose its address. Set `TRUST_PROXY=1` in
  `apps/api/.env`, as Docker and CI do, and restart the API.
- **Sign-in doesn't stick on another device on your network:** the stack is set up for
  `localhost`. To open it from a phone, set `APP_ORIGIN` and `PUBLIC_BASE_URL` to
  `http://<this machine's IP>:3000` and restart.

## License

[MIT](LICENSE)
