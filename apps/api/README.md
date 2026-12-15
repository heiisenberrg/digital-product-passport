# API

The NestJS API of the Digital Product Passport. Setup, commands and environment
variables: the [root README](../../README.md). How it is built: [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).

- `src/`: one module per area (auth, products, passports, tracking, analytics, …)
- `prisma/`: schema, committed migrations, the idempotent seed and its demo data
- `test/`: end-to-end tests (the real app on its own `_test` database)
- Swagger UI at `/docs` when the API runs; the contract is exported to `docs/openapi.json`
