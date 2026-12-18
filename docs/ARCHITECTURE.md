# Architecture

Digital Product Passport (DPP): a company records its products and publishes a public
passport for each one behind a QR code; every scan is counted. This document
covers the system, the main decisions, the database, security, scaling and what comes next.
How to run it: [README](../README.md).

## 1. System architecture

```mermaid
flowchart LR
  browser["Browser<br/>back office"]
  phone["Phone<br/>scans a QR code"]
  subgraph stack["docker compose"]
    web["web<br/>Next.js 16 :3000<br/>pages, /api and /q rewrites"]
    api["api<br/>NestJS 12 :4000<br/>REST, Swagger at /docs"]
    migrate["migrate<br/>runs once:<br/>migrations + seed"]
    db[("PostgreSQL 17")]
    redis[("Redis 8<br/>cache, rate limits<br/>(optional)")]
    files[("uploads volume<br/>pictures, PDFs")]
  end
  browser -->|"same origin"| web
  phone -->|"GET /q/{uuid}"| web
  web -->|"/api/* (prefix removed), /q/*"| api
  web -->|"server-side: GET /passport/{uuid}"| api
  api --> db
  api --> files
  api -.-> redis
  migrate --> db
  migrate --> files
```

- **Two apps, one origin.** The browser only talks to the web app. Next.js forwards
  `/api/*` to the API (removing the prefix) and `/q/*` unchanged, so sign-in cookies are
  first-party and no CORS is needed. The API keeps the brief's exact paths with no prefix:
  `GET :4000/passport/{uuid}` returns JSON.
- **The API is a modular monolith**: one NestJS process, one module per area: `auth`,
  `users`, `organization`, `catalog` (countries, categories), `products` (with materials,
  sustainability, images, certifications, documents), `files`, `passports` (publishing,
  public passports, QR codes), `tracking`, `analytics`, `dashboard`, `health`, `cache`
  (Redis).
- **The web app** renders the public pages on the server, whole and per visit: the
  passport (live, withdrawn, or a link it can't find) and `/status`. No sign-in, and
  nothing streams in for a script to place, so they read with scripts off. The back
  office is client-rendered with TanStack Query over a client generated from the
  API's OpenAPI document.

**Publishing a product** (`POST /products/{id}/publish`), in one transaction: lock the
product row, read the draft, build a **snapshot** (every field the public page shows, the
organization's branding included), check it is complete (description, dates, origin, cover,
sustainability, materials totalling 100%), hash it (SHA-256 of canonical JSON), then create
the passport on first publish (a random public UUID, which the QR code encodes) and add
version *n + 1*. The public page reads only the current snapshot, never the editable draft.

**A QR scan:** the code holds `{PUBLIC_BASE_URL}/q/{uuid}`. The API records a scan event
(time, IP, browser, OS, device, language, country) and answers `302` to
`/passport/{uuid}?src=qr`. Opening the page directly sends a view beacon instead (once
per browser session), so every visit is counted once, as `QR` or `DIRECT`.

## 2. Design decisions

| Decision | Why | Trade-off |
|---|---|---|
| **Modular monolith**, not microservices | One team, one database, transactions across products and passports | Modules keep their boundaries by discipline |
| **Frozen snapshot per version** (`passport_versions.snapshot` jsonb + content hash) | A published passport must not change when the draft is edited. "Verified" means two checks passed: the snapshot, hashed again when the page is built, still equals the hash saved with it, and a document or picture is served only while its file's recorded SHA-256 equals the one in the snapshot | Data is copied per version (a few KB). The hash sits in the same row as the snapshot, so "Verified" catches an accidental or partial change, not a deliberate one by someone who can write to the database: they could change the snapshot and its hash together |
| **QR code points at a redirect** (`/q/{uuid}`), drawn on request | Scans are counted without JavaScript; the code never changes, even across versions; nothing to store | A scan costs one extra round trip |
| **JWT access token (15 min) + rotating refresh token (7 days), both httpOnly cookies** | No token in JavaScript (XSS can't steal it); reuse of a rotated refresh token revokes the whole family | Cookies need CSRF protection (below). Tabs share the cookies, so the web app refreshes in one tab at a time (a Web Lock, `dpp-refresh`): a tab that waited tries its request again with the cookies the other tab set, and refreshes only if that still gets a 401. A page left mid-refresh releases the lock before the API has answered, and never gets the answer: the API takes copies of one token in turn and exchanges a token replaced under 30 s ago again while its successor is unused. The turns are per API process: copies reaching two instances at the same moment still end the session |
| **Every query scoped by the signed-in user's organization** | Company data is isolated by construction; the organization never comes from the request | Shared tables rather than a schema per company |
| **Exact brief paths, no `/api` prefix on the API** | The brief's endpoints are literal; the prefix exists only on the web origin | Two path spaces to keep in mind |
| **One schema per contract** (Zod → validation, OpenAPI, web types) | Request validation, Swagger and the web app's types can't drift apart | Schemas are written with OpenAPI in mind |
| **Swappable edges**: file storage (`@nestjs/storage`, local disk now), `GeoLocator` (local IP2Location LITE snapshot) | Country estimates use the public IPv4 network independently of browser language. The API makes no external lookup. | VPNs and relays can change the estimate. Native IPv6 and unknown addresses have no country. |
| **Soft delete** (`deleted_at`) for products and categories | A deleted product's passport stays reachable as "withdrawn", with its scan history | Unique rules are partial indexes over live rows |
| **Withdrawn, with a reason**: a passport is withdrawn because its product was deleted (`PRODUCT_DELETED`) or an administrator unpublished it (`UNPUBLISHED`) | Restoring a product reactivates only what its delete withdrew, so a passport unpublished on purpose stays offline; the back office can say "Product deleted" or "Unpublished" and offer Restore or Open editor | Restoring is refused while a live product has the same SKU and serial number: the partial unique index would be broken |
| **Changes pending, by content**: a published product whose saved data differs from its live version | Publishing sets the product's `updatedAt` to the version's `publishedAt`, so only products edited since can differ; those few are compared by content (the snapshot without the issuer), so an undone edit or a delete and restore shows nothing pending | Each page of the Products list builds the snapshot of every product edited since its last publish, to count them (the deleted list, and a list asking `pendingCount=skip`, check only the products they show); a new logo or brand colour isn't counted as pending, though it reaches each passport at its next publish. The API refuses a publish identical to the live version (409, by its content hash, the issuer included), so a new logo alone still publishes; the Compare page disables Publish when its comparison is empty |
| **Versions compared in the browser**: the API serves any version as its passport page showed it (`GET /products/{id}/versions/{n}`), and the web app diffs two of them, or one and the preview of the saved changes | The API stays two plain reads of frozen snapshots; the wording of a change ("Elastane added · 2%", a word-level diff of the description) is presentation, tested as a pure function | Another client would have to diff for itself; a compare endpoint can be added if one needs it |
| **Search in Postgres**: a generated, weighted `tsvector` (name, SKU and serial number above the description) with a GIN index, plus `pg_trgm` for parts of words and codes | No search service to run or keep in sync: "jackets" finds "Jacket" (English stemming), "fjell" finds "Fjellvind" (prefix), "JKT-20" finds a SKU (trigram `ILIKE`). Exact matches rank first, then those that start with the search, then the rest by text rank | No typo tolerance or synonyms; a dedicated engine (OpenSearch, Meilisearch) is the step up if the catalogue outgrows it |
| **A list's search, filters, order and page live in the URL** (`?q=&status=&page=&rows=`) | A search can be shared, bookmarked and come back to with Back; a page, filter or order adds a history entry, so Back undoes it, while typing replaces the entry instead of adding one per word | Those pages read the request, so they render behind a Suspense boundary. The Users list keeps only its search there: it isn't paged, as an organization has tens of people and the page needs them all for its summary and the last-administrator rule |
| **Audit entries written in the change's own transaction** (`recordChange(tx, …)` in each service) | An entry exists exactly when its change does: a refused or failed change records nothing, a saved one can't lose its entry | Each service names its action and fields; a change made outside the services (a SQL fix) goes unrecorded |
| **The request id and IP reach services through `AsyncLocalStorage`**, set by a global interceptor | Services keep plain signatures; an entry carries the same request id as the server log and the error a person quotes | An implicit context: outside a request (the seed, a script) both are null |
| **Changes stored as the words people read** (`{field, before, after}`, "62% · Italy · recyclable", "14 Sep 2026") | An entry reads as it did when written, even after a category is renamed or a product deleted; nothing to join or re-derive | Wording is frozen per entry: rephrasing a label later leaves older entries as they were |
| **Append-only, in the database**: triggers refuse `UPDATE`, `DELETE` and `TRUNCATE` on `audit_logs` | Neither the application nor a slip in someone's SQL can rewrite history | A wrong entry is corrected by a later one; purging old entries needs the triggers lifted on purpose. The table's owner can lift them: in Docker Compose the API connects as that owner, so a production setup would give the API a role with only `INSERT` and `SELECT` on the table |
| **Cache-aside in Redis, invalidated by a revision per organization**: the dashboard (30 s), analytics (10 s) and public passports (1 h) are cached; any successful write by a signed-in person replaces the organization's revision, which every cached entry checks | One write makes everything the organization's pages show stale, on every API instance, with no list of keys to find and delete; a passport stays cached across views until its organization changes something or the day changes | Any write drops all of the organization's cached pages, even unrelated ones; a change made outside the API (a SQL fix) shows only when the entry expires |
| **Redis is optional and fails fast**: without `REDIS_URL` nothing is cached; while Redis is down, a call skips it when the client knows it is offline and otherwise gives up after 300 ms, and the page comes from the database | The cache can make the app faster but never take it down; `/health` reports the cache yet answers 503 only for the database | While Redis is down, every request reads the database and each API instance counts its own rate limits |
| **Rate limits counted in Redis** (a `@nestjs/throttler` storage: one Lua script, a fixed window with blocking) | API instances share one count, so 5 sign-in attempts a minute means 5, not 5 per instance; the script makes the count and the block one atomic step | When Redis fails, each instance counts in memory until it is back |
| **`@nestjs/cache-manager` with Keyv's Redis store**, one node-redis client shared with the throttler, no in-memory layer in front | The first-party package; a memory layer would keep entries another instance has already made stale | `@nestjs/resilience` isn't used: command timeouts and the offline check already fail fast, and a breaker would add little in front of one client |
| **A cached passport keeps its "Verified" result** | The hash is checked when the entry is built, not on every view | A snapshot altered in SQL still shows as verified for up to an hour, or until the organization's next change. A passport's first read comes before its organization is known, so it is kept under a revision that matches none: the second view reads the revision, then the database. One more database read per passport each time its entry expires |
| **Uploads sent with `XMLHttpRequest`, behind the same openapi-fetch client** | `fetch` can't report upload progress; the XHR transport stands in as the client's `fetch` for one call, so the typed request, the session refresh on a 401 and the error shape stay as they are. The refresh is one shared single-flight call, since a refresh token works once | Two transports to keep in step; an answer's body is read whole, fine for the small JSON the upload endpoints send |
| **react-dropzone for the drop zones, dnd-kit for the gallery order** | Both are headless, so zones and cards keep the design's MUI look; dnd-kit sorts with the keyboard and announces each step in our own words. Dropzone's click and key handling is off: a real button opens the file picker | Two small libraries; `@dnd-kit/react`, the next major, is skipped while it is before 1.0 |
| **One upload at a time, each one cancellable** | Progress is easy to follow, the API checks the gallery limit (12) at each file, and a cancelled file never half-lands: Cancel stops the upload while the file is still being sent, so the request is aborted and nothing is saved. Once the whole file is sent, the API saves it: the area says "Saving…" and Cancel is gone | Several images take a little longer than in parallel |
| **Files checked in the browser with the API's rules, and again by the API** | A wrong type or a file too large is refused at once, before a byte is sent; the API still sniffs each file's bytes, so a renamed file is refused all the same, in the same words | The limits live in two places (`apps/web/src/lib/files/file-rules.ts` and the API's `files/uploads.ts`) |
| **A request the client abandoned is logged, not answered** | A cancelled upload makes the stream fail; the error filter sees the closed socket and the abort's own error (multer's `Request aborted` or `Request closed`, or `ECONNRESET`) and writes one info line instead of an error with a stack. Any other error after the client left, such as a database fault, is still logged as an error | An abort that fails some other way (a new multer message) is logged as an error: noisy, never hidden |
| **The PDF is drawn by the web app, from the public passport** | A Next route handler (`/passport/{id}/pdf`) renders the public passport with `@react-pdf/renderer`, so the PDF can't show anything the page doesn't. It is made from the live version each time it's asked for (`no-store`), so it always matches the link | About half a second of the web server's CPU per PDF, on a public route |
| **The public QR code also comes as a PNG** | react-pdf can't embed an SVG file; `GET /passport/{id}/qr?format=png` gives a 1024 px PNG from the same generator, so the PDF's code is the page's code | One more format on a public endpoint |
| **sharp converts the cover and the logo** | react-pdf reads only JPEG and PNG, and covers may be WebP. The cover becomes a JPEG of at most 1200 px, on white and turned upright; the logo a PNG of at most 600 × 160 that keeps its transparency. A PDF stays around 80 KB | A native dependency; Next already ships the same version |
| **IBM Plex fonts committed in the repo, with their licence (OFL)** | The PDF reads the font files from disk. The `@ibm/plex-*` npm packages run an IBM telemetry script on install; the three WOFF files (240 KB) have the full glyph sets, ₂ included, and `next.config.ts` traces them into the standalone build | Updating the fonts is a manual copy |
| **react-pdf's quirks worked around in `PassportPdf.tsx`** | In 4.9 a line height on the page, or on a fixed element, stops the header and footer from being drawn, so each block sets its own. A newline inside a text pulls in a Helvetica fallback, so an ID or a link wrapped in the passport box is a text per line. Hyphenation is off | To recheck at each react-pdf upgrade; tests check the page count, A4 and that only the embedded fonts are used |
| **The PDF button fetches the file, then saves it** | A plain link shows nothing while the PDF is made, and an error page if it fails. Fetched as a blob, the button can say "Preparing PDF…", a toast can offer Try again, and the file keeps the name the server gives it (`{SKU}-passport.pdf`) | The PDF is held in the browser's memory for a moment |
| **Integration tests on a real PostgreSQL and Redis, not mocks** | The API's rules live partly in the database (constraints, the audit log's append-only trigger, full-text search, time-zone bucketing): only the real thing tests them. Each run migrates its own `_test` database; the files run one after another | About 30 s a run, and the tests need Docker |
| **One coverage figure for the unit and integration suites, gated at 95 % (85 % of branches)** | Vitest's projects run both suites in one process, so a rule covered only over HTTP still counts. Generated code, the start-up file and the tests themselves are left out. The gate sits just under today's figures, so coverage can't quietly slide | Coverage says what ran, not what was checked: it's a floor, not a goal |
| **Component tests on happy-dom** | Testing Library tests the parts with behaviour the way a person uses them (roles, names, focus). jsdom 31 needs Node 24.15 or later; happy-dom runs on any Node 20+ | happy-dom is less complete than jsdom; a component that needs layout is left to Playwright |
| **Playwright in its own workspace package, against the running stack** | It tests what ships: the built web app and API, on a seeded database, through the real proxy, cookies and file uploads. One sign-in is saved and reused (sign-in is rate limited) | Needs the stack up; it adds a product to the database each run |
| **axe on every page, in light and dark** | WCAG 2.2 AA is checked where it breaks: dark mode found two contrast failures (a link, the charts' "Today"), fixed with two tokens, `dpp.link` and `dpp.chartHighlightText` | axe finds about a third of accessibility errors; keyboard and screen-reader passes stay manual |
| **Layout checked by width, not by pixels** | At 375, 768 and 1280 px every page must not scroll sideways, and a screenshot of each goes into the report. Pixel baselines differ by operating system and font rendering | A visual change that doesn't overflow isn't caught |
| **CI on GitHub Actions: four jobs in parallel, actions pinned to commits** | Checks, API integration and coverage, end to end, and images run side by side (about as long as the slowest). A pinned commit can't be moved under us; the OpenAPI check fails when the contract and the web app's types fall out of step | Pins need updating by hand (or by Dependabot) |
| **The web app adds the address that reached it to `X-Forwarded-For`** | Next.js's rewrites pass a client's own `X-Forwarded-For` to the API untouched and add nothing, so a client could pick the address behind sign-in limits, scans and the audit log. Node announces every request on a diagnostics channel before Next.js reads it; `register()` in `src/instrumentation.ts` appends the peer there, as nginx does, and the API believes that one hop (`TRUST_PROXY=1` in Docker and CI) | Requests in the second before the server is ready pass as they came, and WebSocket upgrades skip the hook (the API has none). `1` is only safe where nothing but the web app reaches the API, so the default stays `loopback`; behind a reverse proxy it must be `2` |
| **PDFs kept by what they show, a few made at once** | Anyone with a link can ask for a PDF, and making one takes the web server's CPU. Kept under the passport as served plus the footer's day, a PDF is never older than its passport; requests that arrive together share one making; past 2 at once and 8 waiting the route answers 503 with `Retry-After`. Not a per-visitor limit: a burst from many addresses is what costs, and this covers it | Per web instance and in memory (30 PDFs, a few MB); a restart starts empty |
| **Optional peers the API never loads are left out at install** (`.pnpmfile.cjs`) | pnpm links an optional peer the workspace has, even in a `--prod` install, so the API image carried the Prisma CLI, Prisma Studio and TypeScript. Without them, and on Alpine (no dependency is a native addon), the image went from 924 MB to 479 MB | The hook runs on every install and the lockfile records its checksum, so both Dockerfiles copy it |
| **Layout test looks for text that escapes a scrolling box** | Visually hidden text is absolutely positioned: in a scrolling box that isn't positioned itself, it escapes and widens the page, at some widths only. The check found the products table | Checks the pages as the seed shows them |
| **Italian by choice, kept in a cookie** (`locale`) | English for everyone until they press EN \| IT (sign-in, the sidebar, Settings, the public passport); the words change in place and the choice is remembered. Each language is one message set, the Italian typed as the English so a missing word fails the build. Pages stay prebuilt in English: a script that runs before the first paint (`LocaleScript`) hides the page while it turns Italian, so English never flashes, and CSS shows it after 1 s whatever happens. On the server, only what already renders per visit reads the cookie: the public passport and its PDF (`?lang=` names the PDF's language) | What stays English: the API's messages (marked `lang="en"` for screen readers, under an Italian heading), the pages' metadata (the tab title follows once the page runs), the PDF route's error answers, and the data as people wrote it. An Italian visitor's first paint waits for the script |
| **Motion that says something, only where it may play** | One-offs of 600 ms or less: the public passport's sections rise in, figures count, the verified tick draws, the published QR code draws in and a seal lands. All of it sits in one media query (`MOTION_OK`, `motion.ts`: a screen, scripts on, no request for less motion), so print, "reduce motion" and a page without its script show the final state; a section still waiting for its script shows after 2.5 s. Inside the app (Preview, past versions) the passport stays still: looking again is repeated work | The design's rule is that only `transform` and `opacity` move. Two exceptions animate other properties: the tick's `stroke-dashoffset` (15 px) and the QR code's `clip-path` (160 px), small enough that repainting them costs nothing measurable. The journey runs with motion, to see it end; the other end-to-end tests use "reduce motion" |
| **Dates in the organization's time zone** | "Today" and "this week" start at the company's local midnight; Postgres does the bucketing | Each analytics query passes the zone |

## 3. Database design

```mermaid
erDiagram
  organizations ||--o{ users : employs
  organizations ||--o{ categories : defines
  organizations ||--o{ products : owns
  organizations ||--o{ files : stores
  users ||--o{ refresh_token_families : "signs in"
  refresh_token_families ||--o{ refresh_tokens : rotates
  categories ||--o{ products : classifies
  countries ||--o{ products : "origin of"
  countries ||--o{ materials : "origin of"
  products ||--o{ materials : "made of"
  products ||--o| product_sustainability : has
  products ||--o{ product_images : shows
  products ||--o{ certifications : holds
  products ||--o{ product_documents : documents
  files ||--o{ product_images : "stored as"
  files ||--o{ certifications : "stored as"
  files ||--o{ product_documents : "stored as"
  products ||--o| passports : "published as"
  passports ||--|{ passport_versions : versions
  passports ||--o{ scan_events : "scanned as"
  organizations ||--o{ audit_logs : records
  users ||--o{ audit_logs : "acts in"
```

- **Normalized to 3NF.** Countries (ISO 3166-1) and categories are lookup tables;
  measurements and percentages are `numeric`, never floats; ids are UUIDs; times are
  `timestamptz`. Files are immutable rows (`storage_key`, type, size, SHA-256) that a
  picture, certificate or document points at.
- **Two deliberate exceptions.** `passport_versions.snapshot` copies the published data, so
  a passport is an immutable record (see above). `scan_events.organization_id` repeats the
  passport's organization so organization-wide analytics use one index.
- **The audit log** (`audit_logs`) names its entity by type, id and name rather than by
  foreign key, so an entry outlives what it describes; its details and changes are jsonb (an
  object and an array, by CHECK), and triggers make the table append-only. Indexed by
  `(organization_id, created_at DESC)` for the log and `(entity_type, entity_id, created_at
  DESC)` for a product's history. The migration backfilled what the existing data already
  told: each product's creation, each published version and each delete.
- **Rules in the database, not only in code.** CHECK constraints (hand-written in the
  migrations): material percentage in (0, 100], recycled share 0–100, repairability 0–10,
  certificate expiry ≥ issue date, normalized emails, non-blank names, a withdrawal date and
  reason exactly when a passport is withdrawn. Partial unique indexes: SKU + serial number
  per organization and category names among live rows, one cover per product; also one
  document of each kind per product. Foreign keys are `RESTRICT`, except a product's own
  parts (materials, sustainability, images, certifications, documents), which cascade.
- **Indexes for the reads that matter:** `scan_events (organization_id, occurred_at DESC)` and
  `(passport_id, occurred_at DESC)` for analytics and the dashboard, `products
  (organization_id, status)` for lists, `passports (organization_id, status)`; for search,
  GIN indexes on `products.search_vector` and trigram GIN indexes on name, SKU and serial
  number. Lists page with `LIMIT`/`OFFSET` (100 rows at most), plenty at catalogue size;
  keyset pages are the step up for very deep lists.
- **Migrations** are committed SQL (Prisma Migrate). The seed is idempotent and runs on every
  stack start.

## 4. Security approach

- **Authentication:** email + password hashed with scrypt (Node's crypto, self-describing
  parameters). Sign-in is limited to 5 attempts a minute per IP and email, and 20 a minute
  per IP whatever the email, so one client can't try a password on many accounts (each try
  costs a deliberately slow hash). Access tokens are
  HS256 JWTs signed with `JWT_SECRET`; refresh tokens are random, stored as SHA-256 hashes,
  single use, grouped in families so a replayed token ends that session everywhere. One
  exception, for a refresh whose answer was lost (a page left mid-refresh): a token
  replaced less than 30 seconds ago whose successor nobody used is exchanged again,
  and its successor is spent instead, so whoever holds that one still ends the session.
- **First sign-in.** Administrator-created users start with `mustChangePassword`.
  After verifying the temporary password, login returns `401 password_change_required`
  without session cookies. The sign-in page keeps the credential in memory while the
  user chooses a different password. The rate-limited `POST /auth/first-password`
  verifies it again. A single transaction checks the account is active and the version
  and flag still match, saves the new hash, clears the flag, increments the version,
  revokes existing sessions and records the change. Only one concurrent request can win.
  A fresh login with the new password starts the session. Seeded reviewers skip this step.
- **Authorization:** deny by default; every route declares who may call it.

  | | Administrator | Editor | Signed out |
  |---|---|---|---|
  | Products and their parts, uploads, publish | ✓ | ✓ | |
  | Delete products | ✓ | | |
  | Users, categories, organization | ✓ | | |
  | Dashboard, analytics, passports list | ✓ | ✓ | |
  | Public passport, QR redirect, view beacon, health | ✓ | ✓ | ✓ |

- **Public limits:** per client address, QR scans and the view beacon share 60 a minute, so
  no one inflates a passport's views (past it a scan still opens the passport, unrecorded, and
  the beacon answers 429); a passport's QR code, drawn on request, allows 120; the
  passport itself 300 and its files 1,200 (a full passport shows 14), far above what a
  visitor or the end-to-end tests ask for. The web server's own requests for a passport page
  or its PDF pass the visitor's address on, so they count against that visitor, not against
  everyone.
- **CSRF:** writes are refused when the browser reports another site (`Sec-Fetch-Site`,
  `Origin`); the web app's origin is trusted explicitly. Cookies are `SameSite=Lax`, and
  `Secure` when the app is served over https.
- **Validation:** every body, parameter and query goes through a Zod schema; errors come back
  as RFC 9457 problem+json listing each field.
- **Uploads:** the file type is read from the bytes, not the name (JPEG, PNG, WebP up to 5 MB;
  PDF up to 20 MB; SVG refused); files get random keys and are served with their detected type.
- **Headers:** the API's answers carry helmet's defaults (CSP, frame-ancestors, nosniff),
  HSTS over https, no `X-Powered-By`. The web app's pages forbid framing (`frame-ancestors
  'none'`, `X-Frame-Options`), sniffing and full referrers, and set `base-uri`, `form-action`
  and `object-src` (`next.config.ts`). *Known limit:* no script policy on pages: one that
  matters needs a nonce per response, which would make every page dynamic. HSTS for pages
  belongs to the proxy that serves https.
- **API docs:** Swagger UI is public, as the brief asks, and forgets a pasted token on reload
  instead of keeping it in the app origin's `localStorage`.
- **Secrets:** only in environment variables, validated at start; `.env` files are
  gitignored. The example secrets start with `local-only`, and the API and seed refuse them
  when the app is served over https.
- **Logs:** structured JSON (pino) with a request id; only method, URL and status are logged,
  never headers, cookies or bodies.
- **Visitor data:** scan events keep the IP address, as the brief asks; the public page sets
  no cookies.
- **Client addresses:** the web app adds the address that reached it to `X-Forwarded-For`
  before its `/api` and `/q` rewrites pass a request on (`src/instrumentation.ts`), and the API
  believes that hop only (`TRUST_PROXY=1` in Docker and CI, where nothing else reaches it; `2`
  behind a reverse proxy; `loopback` by default, which fails safe). An address a
  client writes itself stays in front, ignored: sign-in limits, scans and the audit log get the
  real one. *Known limit:* requests that reach the web server in the second before it is ready
  (it listens before `register()` runs) are passed on as they came.
- **Public PDFs:** the route keeps each PDF by what it shows and makes at most 2 at once, 8
  more waiting, then 503 with `Retry-After`: many requests cost little. It fetches only the
  API's `/passport/…` paths, follows no redirect, and gives up after 10 seconds. *Known
  limit:* one client asking for more passports than are kept can keep the queue full; a
  per-visitor limit belongs to a reverse proxy in front.
- **Known limits, accepted for now:** uploads are never deleted and have no quota, so an
  editor can fill the disk (next: a quota per organization and removal of files nothing
  points to). Emails are unique across organizations, because sign-in is by email alone, so
  an administrator adding a user can learn that an address has an account elsewhere. Sign-in
  returns the access token in its body as well as the cookie, for API clients (Swagger,
  `curl`); a refresh doesn't, so a script on the page can't get one without the password.
- **Containers** run as a non-root user; the database and API ports bind to 127.0.0.1.

## 5. Scalability considerations

- **Stateless API**: sessions live in the database and cookies, so API instances scale
  horizontally behind a load balancer. Rate-limit counters and caches already live in Redis,
  shared by every instance, and invalidation by revision needs no message between them.
  Redis itself can be a managed service; nothing in it is lost for good if it restarts.
- **Reads dominate**: the public passport is one indexed lookup of an immutable snapshot, which
  is cached in Redis for an hour, invalidated by any change in its organization; a CDN in
  front is the next step. Analytics and dashboard queries are index-backed aggregates,
  cached for a minute or less, and can move to a read replica.
- **Scan volume**: `scan_events` grows with traffic. Next steps, in order: monthly partitions on
  `occurred_at`, daily roll-up tables for analytics, then queue-based ingestion so a burst of
  scans never slows the redirect.
- **Files**: the storage interface already supports S3; with object storage and a CDN, the
  API stops serving file bytes.
- **PDFs**: each takes about a quarter of a second of CPU on the web server, once per passport
  and day: the web server keeps them in memory and makes at most 2 at once. Next step: keep
  each version's PDF in object storage, shared by every web instance.

## 6. Possible future improvements

- Visual regression tests with pixel baselines, rendered in one fixed environment (Playwright's container).
- Add native IPv6 coverage, regular database refreshes, IP truncation and a retention period for scans.
- The EU ESPR data model and GS1 Digital Link URIs in the QR codes.
- The interface's language from the browser's (`Accept-Language`) on a first visit, and more
  languages: today English is the default and Italian is chosen with the switch.
- Company self-registration, email invitations, password reset.
- Webhooks on publish; S3 storage and a cloud deployment with HTTPS.
- A storage quota per organization, and removal of uploaded files nothing points to any more.
- A script policy (CSP with nonces) on the web app's pages, and a per-visitor limit on PDFs at
  the reverse proxy.
- Each version's hash signed with a key the database never holds, so "Verified" also holds
  against someone who can write to the database.
